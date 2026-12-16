/**
 * Recorded transitions ("takes"): the board's position when recording started,
 * then the FLX4's own MIDI messages with their timing. Replaying feeds the same
 * messages back through applyMidiMessage. A take's sound, when recorded, is saved
 * separately (takeSound.ts); the take keeps only its id.
 *
 * Saved in this browser's localStorage until accounts exist.
 */

import { applyMidiMessage, type BoardState, initialBoard } from './flx4'
import type { TakeScreen } from './rekordboxScreen'
import type { TakeSound } from './takeSound'

/** One MIDI message: milliseconds after recording started, then the message's bytes. */
export type RecordedMove = [atMs: number, ...bytes: number[]]

export interface Take {
  startBoard: BoardState
  durationMs: number
  moves: RecordedMove[]
  endBoard?: BoardState // the board when Stop was pressed; takes kept before 2026-11-10 lack it
  screen?: TakeScreen // the songs and changes read off rekordbox, when its window was shared
  sound?: TakeSound // what rekordbox played, when the computer's sound was shared
}

export interface KeptTake extends Take {
  id: string
  name: string
  createdAt: string // ISO 8601
}

export const MAX_TAKE_NAME_LENGTH = 100
/** How late a replayed move may be: about three screen frames. */
export const REPLAY_TOLERANCE_MS = 50
const STORAGE_KEY = 'b2b.takes'
const BLANK_BOARD = initialBoard()

export class TakeStorageError extends Error {}

/** A message as a recorded move, or null if the board wouldn't show it. */
export function toMove(atMs: number, message: ArrayLike<number>): RecordedMove | null {
  if (!applyMidiMessage(BLANK_BOARD, message).recognized) return null
  return [Math.max(0, Math.round(atMs)), ...Array.from(message)]
}

/** Applies every move that is due by elapsedMs, starting at nextMove. */
export function advanceReplay(
  board: BoardState,
  moves: RecordedMove[],
  nextMove: number,
  elapsedMs: number,
): { board: BoardState; nextMove: number } {
  let current = board
  let index = nextMove
  while (index < moves.length && moves[index][0] <= elapsedMs) {
    const [, ...bytes] = moves[index]
    current = applyMidiMessage(current, bytes).board
    index += 1
  }
  return { board: current, nextMove: index }
}

/** A move as replay applied it: which recorded move, and how far into the replay. */
export interface AppliedMove {
  index: number
  atMs: number
}

export interface ReplayProgress {
  board: BoardState
  nextMove: number
  applied: AppliedMove[]
  finished: boolean
}

export function newReplay(take: Take): ReplayProgress {
  return { board: take.startBoard, nextMove: 0, applied: [], finished: false }
}

/** The replay one screen frame later. The last frame plays every move left, so none is lost. */
export function replayFrame(
  take: Take,
  progress: ReplayProgress,
  elapsedMs: number,
): ReplayProgress {
  const finished = elapsedMs >= take.durationMs
  const { board, nextMove } = advanceReplay(
    progress.board,
    take.moves,
    progress.nextMove,
    finished ? Infinity : elapsedMs,
  )
  const applied = [...progress.applied]
  for (let index = progress.nextMove; index < nextMove; index += 1) {
    applied.push({ index, atMs: Math.round(elapsedMs) })
  }
  return { board, nextMove, applied, finished }
}

export type ReplayReport =
  { passed: true; moves: number; latestMs: number } | { passed: false; problem: string }

/** The first place a value differs between two boards, as words, or null if they match. */
function firstDifference(played: unknown, recorded: unknown, path: string[] = []): string | null {
  if (typeof played === 'object' && played !== null && typeof recorded === 'object' && recorded) {
    for (const key of Object.keys(recorded)) {
      const difference = firstDifference(
        (played as Record<string, unknown>)[key],
        (recorded as Record<string, unknown>)[key],
        [...path, key],
      )
      if (difference) return difference
    }
    return null
  }
  if (played === recorded) return null
  return path.join(' ').replace(/^decks /, 'deck ')
}

/**
 * Compares a finished replay with the take's recording: every move, in order,
 * no more than REPLAY_TOLERANCE_MS late, and the board ending where it did when
 * Stop was pressed. Reports the first thing that differs.
 */
export function checkReplay(
  take: Take,
  applied: AppliedMove[],
  endBoard: BoardState,
): ReplayReport {
  const total = take.moves.length
  let latestMs = 0
  for (let index = 0; index < total; index += 1) {
    const move = applied[index]
    const at = formatSeconds(take.moves[index][0])
    if (!move) {
      return { passed: false, problem: `Move ${index + 1} of ${total} (at ${at}) never played.` }
    }
    if (move.index !== index) {
      return {
        passed: false,
        problem: `Move ${index + 1} of ${total} (at ${at}) played out of order.`,
      }
    }
    const lateMs = move.atMs - take.moves[index][0]
    if (lateMs > REPLAY_TOLERANCE_MS || lateMs < 0) {
      const how = lateMs < 0 ? `${-lateMs} ms early` : `${lateMs} ms late`
      return { passed: false, problem: `Move ${index + 1} of ${total} (at ${at}) played ${how}.` }
    }
    latestMs = Math.max(latestMs, lateMs)
  }
  if (applied.length > total) {
    return {
      passed: false,
      problem: `Replay played ${applied.length} moves, but ${total} were recorded.`,
    }
  }
  const difference = take.endBoard ? firstDifference(endBoard, take.endBoard) : null
  if (difference) {
    return {
      passed: false,
      problem: `The board ended differently from the recording, starting with the ${difference}.`,
    }
  }
  return { passed: true, moves: total, latestMs }
}

function formatSeconds(ms: number): string {
  return `${(ms / 1000).toFixed(2)} s`
}

/** The trimmed name, or a message saying what is wrong with it. */
export function checkTakeName(raw: string): { name: string } | { problem: string } {
  const name = raw.trim()
  if (name.length === 0) return { problem: 'Give the take a name.' }
  if (name.length > MAX_TAKE_NAME_LENGTH) {
    return { problem: `Keep the name under ${MAX_TAKE_NAME_LENGTH} characters.` }
  }
  return { name }
}

export function keepTake(
  take: Take,
  name: string,
  now = new Date(),
  id: string = crypto.randomUUID(),
): KeptTake {
  return { ...take, id, name, createdAt: now.toISOString() }
}

function isKeptTake(value: unknown): value is KeptTake {
  if (typeof value !== 'object' || value === null) return false
  const { id, name, createdAt, durationMs, moves, startBoard } = value as Record<string, unknown>
  return (
    typeof id === 'string' &&
    typeof name === 'string' &&
    typeof createdAt === 'string' &&
    typeof durationMs === 'number' &&
    Array.isArray(moves) &&
    typeof startBoard === 'object' &&
    startBoard !== null &&
    'decks' in startBoard
  )
}

/** Whether a saved take's rekordbox part has the shape b2b writes. */
function isTakeScreen(value: unknown): value is TakeScreen {
  if (typeof value !== 'object' || value === null) return false
  const { decks, changes } = value as Record<string, unknown>
  return (
    typeof decks === 'object' &&
    decks !== null &&
    '1' in decks &&
    '2' in decks &&
    Array.isArray(changes)
  )
}

/** The take without a damaged rekordbox part, so one bad field can't break the list. */
function withValidScreen(take: KeptTake): KeptTake {
  const { screen, ...rest } = take
  return screen === undefined || isTakeScreen(screen) ? take : rest
}

/** The take's sound, if it has the shape b2b writes; a shared sound's address must be https. */
function validSound(value: unknown): TakeSound | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  const { id, offsetMs, url } = value as Record<string, unknown>
  if (typeof id !== 'string' || typeof offsetMs !== 'number' || !Number.isFinite(offsetMs)) {
    return undefined
  }
  if (url === undefined) return { id, offsetMs }
  return typeof url === 'string' && url.startsWith('https://') ? { id, offsetMs, url } : undefined
}

/** A saved or shared take, or null if it isn't one; a damaged rekordbox part or sound is dropped. */
export function parseKeptTake(value: unknown): KeptTake | null {
  if (!isKeptTake(value)) return null
  const { sound, ...rest } = withValidScreen(value)
  const checked = validSound(sound)
  return checked ? { ...rest, sound: checked } : rest
}

/** Kept takes, newest first. Throws TakeStorageError if they can't be read. */
export function loadTakes(storage: Storage): KeptTake[] {
  let parsed: unknown
  try {
    parsed = JSON.parse(storage.getItem(STORAGE_KEY) ?? '[]')
  } catch {
    throw new TakeStorageError('The saved takes could not be read.')
  }
  if (!Array.isArray(parsed)) throw new TakeStorageError('The saved takes could not be read.')
  return parsed
    .flatMap((entry) => parseKeptTake(entry) ?? [])
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export function saveTakes(storage: Storage, takes: KeptTake[]) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(takes))
  } catch {
    throw new TakeStorageError(
      "This browser's storage is full, so the take wasn't saved. Delete an older take and try again.",
    )
  }
}
