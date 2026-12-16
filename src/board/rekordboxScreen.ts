/**
 * What b2b reads off the rekordbox window while recording a take: each deck's
 * song, times, key shift, tempo and stems. rekordbox has no live API for other
 * apps, so b2b reads its screen, which also catches changes made with the mouse.
 *
 * The spots below were measured on my PERFORMANCE layout with the window
 * filling the screen (2026-11-30), as fractions of the window so they hold at
 * any screen resolution. A different layout or window size needs new spots.
 */

import type { Deck } from './flx4'
import type { RecordedMove } from './takes'

export const STEMS = ['drums', 'bass', 'inst', 'vocal'] as const
export type Stem = (typeof STEMS)[number]

export const STEM_NAMES: Record<Stem, string> = {
  drums: 'Drums',
  bass: 'Bass',
  inst: 'Inst',
  vocal: 'Vocal',
}

/** A rectangle as fractions (0 to 1) of the window's width and height. */
export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export const TEXT_FIELDS = ['title', 'artist', 'bpmKey', 'times', 'keyShift', 'tempo'] as const
export type TextField = (typeof TEXT_FIELDS)[number]

export interface DeckSpots {
  text: Record<TextField, Box>
  stems: Record<Stem, Box>
}

// Measured in pixels on a 2000 × 1256 capture of the window, title bar included.
const WINDOW_WIDTH = 2000
const WINDOW_HEIGHT = 1256
const DECK_2_OFFSET = 1076 // deck 2's text sits this far right of deck 1's

function box(x: number, y: number, width: number, height: number): Box {
  return {
    x: x / WINDOW_WIDTH,
    y: y / WINDOW_HEIGHT,
    width: width / WINDOW_WIDTH,
    height: height / WINDOW_HEIGHT,
  }
}

function deckText(offset: number, tempoX: number): Record<TextField, Box> {
  return {
    title: box(115 + offset, 388, 560, 32),
    artist: box(84 + offset, 416, 162, 26),
    bpmKey: box(246 + offset, 416, 100, 26),
    times: box(510 + offset, 413, 164, 30),
    keyShift: box(700 + offset, 417, 102, 26),
    tempo: box(tempoX, 600, 92, 36),
  }
}

/** Stem buttons' left edges; deck 2's sit on the other side of its waveform. */
function deckStems(lefts: [number, number, number, number]): Record<Stem, Box> {
  return Object.fromEntries(
    STEMS.map((stem, index) => [stem, box(lefts[index], 510, 56, 22)]),
  ) as Record<Stem, Box>
}

export const SCREEN_SPOTS: Record<Deck, DeckSpots> = {
  1: { text: deckText(0, 736), stems: deckStems([656, 723, 790, 858]) },
  2: { text: deckText(DECK_2_OFFSET, 1188), stems: deckStems([1141, 1209, 1277, 1345]) },
}

/** What one read of the screen found on a deck. Null where the text couldn't be read. */
export interface DeckScreen {
  title: string
  artist: string
  bpm: number | null
  key: string | null // Camelot, like 9A
  keyShift: number | null // semitones, 0 when unshifted
  elapsedMs: number | null
  remainingMs: number | null
  tempoBpm: number | null // the playing tempo shown on the jog
  stems: Record<Stem, boolean> // true while that part plays
}

export interface ScreenRead {
  atMs: number // performance.now() when the frame was grabbed
  decks: Record<Deck, DeckScreen>
}

/** Text read off the screen with stray marks and doubled spaces cleaned up. */
export function cleanText(raw: string): string {
  return raw
    .replace(/[|_~"“”`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

// The tenths digit must touch the seconds, so it is never taken from the next time.
const TIME = /(-?)\s?(\d{1,2})\s?[:.]\s?(\d{2})\.?(\d)?/g

/** rekordbox's remaining and elapsed times, like "-01:52.0 02:06.3". */
export function parseTimes(raw: string): { remainingMs: number | null; elapsedMs: number | null } {
  let remainingMs: number | null = null
  let elapsedMs: number | null = null
  for (const [, minus, minutes, seconds, tenths] of raw.matchAll(TIME)) {
    if (Number(seconds) >= 60) continue
    const ms = (Number(minutes) * 60 + Number(seconds)) * 1000 + Number(tenths ?? 0) * 100
    // The remaining time comes first and carries a minus sign; the elapsed time follows.
    if (remainingMs === null && (minus || elapsedMs === null)) remainingMs = ms
    else if (elapsedMs === null) elapsedMs = ms
  }
  return { remainingMs, elapsedMs }
}

/** A BPM like "120.00", also when the decimal point was missed ("12000"). */
export function parseBpm(raw: string): number | null {
  const match = raw.match(/(\d{2,3})\s?[.,]?\s?(\d{2})/)
  if (!match) return null
  const bpm = Number(`${match[1]}.${match[2]}`)
  return bpm >= 40 && bpm <= 250 ? bpm : null
}

// No word boundary before the number: the arrow beside the key is often read as a letter ("C10A").
const CAMELOT = /(?<!\d)(1[0-2]|[1-9])\s?([AB])(?![A-Za-z])/i

export function parseKey(raw: string): string | null {
  const match = raw.match(CAMELOT)
  return match ? `${match[1]}${match[2].toUpperCase()}` : null
}

/** The BPM and key under the artist, like "120.00 9A". */
export function parseBpmKey(raw: string): { bpm: number | null; key: string | null } {
  const bpm = parseBpm(raw)
  // The key follows the BPM, so look for it after the BPM's digits.
  const afterBpm = raw.replace(/^\D*\d{2,3}\s?[.,]?\s?\d{2}/, ' ')
  return { bpm, key: parseKey(afterBpm) }
}

/** The key shift box, like "< 9A ±0 >" or "< 10A +2 >": the key and the shift in semitones. */
export function parseKeyShift(raw: string): { key: string | null; keyShift: number | null } {
  const key = parseKey(raw)
  const afterKey = key ? raw.slice(raw.toUpperCase().indexOf(key.slice(-1)) + 1) : raw
  const shift = afterKey.match(/([+\-−±]|\bt)\s?(\d{1,2})/)
  if (!shift) {
    // rekordbox writes ±0 only when unshifted, and the ± is often read as a 2 ("20").
    return { key, keyShift: /(^|\D)2?0(\D|$)/.test(afterKey) ? 0 : null }
  }
  const amount = Number(shift[2])
  if (amount > 12) return { key, keyShift: null }
  const negative = shift[1] === '-' || shift[1] === '−'
  return { key, keyShift: negative ? -amount : amount }
}

/**
 * Whether a stem button is lit, from its pixels (RGBA, 4 bytes each). Lit buttons
 * have a coloured border and label; muted ones are grey.
 */
export function stemIsLit(pixels: ArrayLike<number>): boolean {
  let colourful = 0
  const count = pixels.length / 4
  for (let index = 0; index < pixels.length; index += 4) {
    const red = pixels[index]
    const green = pixels[index + 1]
    const blue = pixels[index + 2]
    if (Math.max(red, green, blue) - Math.min(red, green, blue) > 80) colourful += 1
  }
  return count > 0 && colourful / count > 0.03
}

/** A deck's screen from the text read in each spot, and its stem buttons. */
export function deckScreenFrom(
  text: Record<TextField, string>,
  stems: Record<Stem, boolean>,
): DeckScreen {
  const { bpm, key: libraryKey } = parseBpmKey(text.bpmKey)
  const { key: shiftedKey, keyShift } = parseKeyShift(text.keyShift)
  return {
    title: cleanText(text.title),
    artist: cleanText(text.artist),
    bpm,
    key: shiftedKey ?? libraryKey,
    keyShift,
    ...parseTimes(text.times),
    tempoBpm: parseBpm(text.tempo),
    stems,
  }
}

/** A change seen on the rekordbox screen during a take, at a time from the take's start. */
export type ScreenChange =
  | { atMs: number; deck: Deck; kind: 'song'; title: string; artist: string }
  | { atMs: number; deck: Deck; kind: 'key'; from: string; to: string; keyShift: number | null }
  | { atMs: number; deck: Deck; kind: 'stem'; stem: Stem; on: boolean; by?: 'pad' | 'mouse' }

/** The values a change is reported for. Times and tempo change all the time, so they aren't. */
interface Watched {
  song: string
  key: string
  stems: Record<Stem, boolean>
}

function watched(deck: DeckScreen): Partial<Watched> {
  return {
    song: deck.title || undefined,
    key: deck.key ? `${deck.key}|${deck.keyShift ?? ''}` : undefined,
    stems: deck.stems,
  }
}

/**
 * Follows the screen read by read. A value counts only once two reads in a row
 * agree on it, so one misread never shows up as a change.
 */
export interface ScreenLog {
  startedAt: number
  confirmed: Record<Deck, DeckScreen | null>
  previous: Record<Deck, DeckScreen | null>
  previousAt: Record<Deck, number> // when the previous read was grabbed, from the take's start
  first: Record<Deck, DeckScreen | null>
  firstAt: Record<Deck, number | null>
  changes: ScreenChange[]
}

export function newScreenLog(startedAt: number): ScreenLog {
  return {
    startedAt,
    confirmed: { 1: null, 2: null },
    previous: { 1: null, 2: null },
    previousAt: { 1: 0, 2: 0 },
    first: { 1: null, 2: null },
    firstAt: { 1: null, 2: null },
    changes: [],
  }
}

function sameStems(a: Record<Stem, boolean>, b: Record<Stem, boolean>): boolean {
  return STEMS.every((stem) => a[stem] === b[stem])
}

function deckChanges(
  deck: Deck,
  atMs: number,
  before: DeckScreen,
  now: DeckScreen,
): ScreenChange[] {
  const changes: ScreenChange[] = []
  const was = watched(before)
  const is = watched(now)
  if (is.song && was.song && is.song !== was.song) {
    changes.push({ atMs, deck, kind: 'song', title: now.title, artist: now.artist })
  } else if (is.key && was.key && is.key !== was.key && before.key && now.key) {
    changes.push({ atMs, deck, kind: 'key', from: before.key, to: now.key, keyShift: now.keyShift })
  }
  for (const stem of STEMS) {
    if (before.stems[stem] !== now.stems[stem]) {
      changes.push({ atMs, deck, kind: 'stem', stem, on: now.stems[stem] })
    }
  }
  return changes
}

/** Whether two reads agree on everything a change is reported for. */
function agree(a: DeckScreen, b: DeckScreen): boolean {
  const first = watched(a)
  const second = watched(b)
  return first.song === second.song && first.key === second.key && sameStems(a.stems, b.stems)
}

/** The log with one more read added. */
export function logRead(log: ScreenLog, read: ScreenRead): ScreenLog {
  const next: ScreenLog = {
    ...log,
    confirmed: { ...log.confirmed },
    previous: { ...log.previous },
    previousAt: { ...log.previousAt },
    first: { ...log.first },
    firstAt: { ...log.firstAt },
    changes: [...log.changes],
  }
  const atMs = Math.max(0, Math.round(read.atMs - log.startedAt))
  for (const deck of [1, 2] as const) {
    const now = read.decks[deck]
    if (!next.first[deck] && now.title) {
      next.first[deck] = now
      next.firstAt[deck] = atMs
    }
    const previous = log.previous[deck]
    next.previous[deck] = now
    next.previousAt[deck] = atMs
    if (!previous || !agree(previous, now)) continue
    // A change is dated by the read where it first showed, the one before this.
    const confirmed = log.confirmed[deck]
    if (confirmed) next.changes.push(...deckChanges(deck, log.previousAt[deck], confirmed, now))
    next.confirmed[deck] = now
  }
  return next
}

/** A deck in a kept take: the song, and where in it the take started and ended. */
export interface TakeDeck {
  title: string
  artist: string
  key: string | null
  startMs: number | null // position in the song when Record was pressed
  endMs: number | null // position in the song when Stop was pressed
}

export interface TakeScreen {
  decks: Record<Deck, TakeDeck>
  changes: ScreenChange[]
}

/** The song's position at the take's start, counting back from the first read if it came later. */
function positionAt(screen: DeckScreen | null, readAtMs: number | null, atMs: number) {
  if (!screen || screen.elapsedMs === null || readAtMs === null) return null
  return Math.max(0, screen.elapsedMs - Math.max(0, readAtMs - atMs))
}

// Sampler pads send notes 0x30 to 0x37; I mapped the bottom row (pads 5-8) to stems.
const SAMPLER_FIRST_STEM_NOTE = 0x34
const PAD_CHANNEL_DECKS: Record<number, Deck> = { 7: 1, 9: 2 }
/** How long before the screen shows a stem change a pad press can have caused it. */
export const PAD_TO_SCREEN_MS = 2500

/** The stem pad a recorded move pressed, if it was one. */
export function stemPad(move: RecordedMove): { deck: Deck; stem: Stem } | null {
  const [, status, note, velocity] = move
  const deck = PAD_CHANNEL_DECKS[status & 0x0f]
  const index = note - SAMPLER_FIRST_STEM_NOTE
  if ((status & 0xf0) !== 0x90 || !velocity || !deck || index < 0 || index >= STEMS.length) {
    return null
  }
  return { deck, stem: STEMS[index] }
}

/**
 * Marks each stem change as made with an FLX4 pad (pressed just before) or with the
 * mouse. A pad change takes the pad's time, which is exact, rather than the read's.
 */
export function labelStemChanges(changes: ScreenChange[], moves: RecordedMove[]): ScreenChange[] {
  const presses = moves.flatMap((move) => {
    const pad = stemPad(move)
    return pad ? [{ ...pad, atMs: move[0] }] : []
  })
  return changes.map((change) => {
    if (change.kind !== 'stem') return change
    const press = presses.findLast(
      (candidate) =>
        candidate.deck === change.deck &&
        candidate.stem === change.stem &&
        candidate.atMs <= change.atMs &&
        change.atMs - candidate.atMs <= PAD_TO_SCREEN_MS,
    )
    return press ? { ...change, atMs: press.atMs, by: 'pad' } : { ...change, by: 'mouse' }
  })
}

/** The take's songs and changes, from the log and one last read when Stop was pressed. */
export function finishScreenLog(
  log: ScreenLog,
  last: ScreenRead | null,
  durationMs: number,
  moves: RecordedMove[],
): TakeScreen {
  const finished = last ? logRead(log, last) : log
  const lastAt = last ? Math.round(last.atMs - log.startedAt) : null
  const decks = Object.fromEntries(
    ([1, 2] as const).map((deck) => {
      const first = finished.first[deck]
      const end = last?.decks[deck] ?? finished.previous[deck]
      const takeDeck: TakeDeck = {
        title: first?.title ?? end?.title ?? '',
        artist: first?.artist ?? end?.artist ?? '',
        key: first?.key ?? end?.key ?? null,
        startMs: positionAt(first, finished.firstAt[deck], 0),
        endMs:
          end?.elapsedMs != null
            ? end.elapsedMs + Math.max(0, durationMs - (lastAt ?? durationMs))
            : null,
      }
      return [deck, takeDeck]
    }),
  ) as Record<Deck, TakeDeck>
  return { decks, changes: labelStemChanges(finished.changes, moves) }
}

/** A position typed as minutes and seconds, like "2:06" or "2:06.3", or null if it isn't one. */
export function parseClock(raw: string): number | null {
  const match = raw.trim().match(/^(\d{1,3}):([0-5]\d)(?:\.(\d))?$/)
  if (!match) return null
  return (Number(match[1]) * 60 + Number(match[2])) * 1000 + Number(match[3] ?? 0) * 100
}

/** A change as a short line, like "Deck 1 · Drums off (FLX4 pad)". */
export function describeChange(change: ScreenChange): string {
  const deck = `Deck ${change.deck}`
  switch (change.kind) {
    case 'song':
      return `${deck} · loaded ${change.title}${change.artist ? ` — ${change.artist}` : ''}`
    case 'key': {
      const shift = change.keyShift ? ` (${change.keyShift > 0 ? '+' : ''}${change.keyShift})` : ''
      return `${deck} · key ${change.from} → ${change.to}${shift}`
    }
    case 'stem': {
      const how = change.by === 'pad' ? ' (FLX4 pad)' : change.by === 'mouse' ? ' (mouse)' : ''
      return `${deck} · ${STEM_NAMES[change.stem]} ${change.on ? 'on' : 'off'}${how}`
    }
  }
}
