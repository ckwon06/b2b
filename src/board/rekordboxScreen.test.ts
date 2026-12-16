import { describe, expect, it } from 'vitest'
import {
  type DeckScreen,
  finishScreenLog,
  logRead,
  newScreenLog,
  parseBpm,
  parseClock,
  describeChange,
  parseBpmKey,
  parseKeyShift,
  parseTimes,
  type ScreenRead,
  stemIsLit,
  stemPad,
} from './rekordboxScreen'
import type { RecordedMove } from './takes'

describe('parseTimes', () => {
  it('reads the remaining and elapsed times', () => {
    expect(parseTimes('-01:52.0 02:06.3')).toEqual({ remainingMs: 112_000, elapsedMs: 126_300 })
  })

  it('reads times whose decimal points were missed', () => {
    expect(parseTimes('01:520 02:063')).toEqual({ remainingMs: 112_000, elapsedMs: 126_300 })
  })

  it('never borrows a digit from the next time', () => {
    expect(parseTimes('-00:52 02:50')).toEqual({ remainingMs: 52_000, elapsedMs: 170_000 })
  })

  it('gives null for text that holds no times', () => {
    expect(parseTimes('MASTER')).toEqual({ remainingMs: null, elapsedMs: null })
  })
})

describe('parseBpmKey', () => {
  it('reads the BPM and key', () => {
    expect(parseBpmKey('120.00 9A')).toEqual({ bpm: 120, key: '9A' })
    expect(parseBpmKey('124.00 10A')).toEqual({ bpm: 124, key: '10A' })
  })

  it('reads a BPM without its decimal point', () => {
    expect(parseBpm('12389')).toBe(123.89)
  })
})

describe('parseKeyShift', () => {
  it('reads an unshifted key', () => {
    expect(parseKeyShift('< 9A ±0 >')).toEqual({ key: '9A', keyShift: 0 })
  })

  it('reads ±0 that came back as 20, beside an arrow read as a letter', () => {
    // What Tesseract made of my screenshot on 2026-11-30.
    expect(parseKeyShift('{9A 20>')).toEqual({ key: '9A', keyShift: 0 })
    expect(parseKeyShift('C10A 20>')).toEqual({ key: '10A', keyShift: 0 })
  })

  it('reads keys shifted up and down', () => {
    expect(parseKeyShift('< 11A +2 >')).toEqual({ key: '11A', keyShift: 2 })
    expect(parseKeyShift('< 8B -1 >')).toEqual({ key: '8B', keyShift: -1 })
  })
})

describe('stemIsLit', () => {
  const pixels = (colour: number[], count: number) =>
    Array(count)
      .fill([...colour, 255])
      .flat()

  it('sees a coloured button as lit', () => {
    expect(stemIsLit([...pixels([30, 200, 60], 10), ...pixels([25, 25, 25], 90)])).toBe(true)
  })

  it('sees a grey button as muted', () => {
    expect(stemIsLit([...pixels([150, 150, 150], 10), ...pixels([25, 25, 25], 90)])).toBe(false)
  })
})

const ALL_ON = { drums: true, bass: true, inst: true, vocal: true }

function deck(change: Partial<DeckScreen> = {}): DeckScreen {
  return {
    title: 'Talking Body',
    artist: 'Tove Lo',
    bpm: 120,
    key: '9A',
    keyShift: 0,
    elapsedMs: 126_300,
    remainingMs: 112_000,
    tempoBpm: 123.89,
    stems: ALL_ON,
    ...change,
  }
}

function read(atMs: number, deck1: DeckScreen, deck2 = deck({ title: 'Whisper My Name' })) {
  return { atMs, decks: { 1: deck1, 2: deck2 } } satisfies ScreenRead
}

describe('logRead', () => {
  it('logs a key change once two reads agree on it', () => {
    let log = newScreenLog(1000)
    log = logRead(log, read(1000, deck()))
    log = logRead(log, read(2000, deck()))
    log = logRead(log, read(3000, deck({ key: '10A', keyShift: 1 })))
    expect(log.changes).toEqual([])
    log = logRead(log, read(4000, deck({ key: '10A', keyShift: 1 })))
    expect(log.changes).toEqual([
      { atMs: 2000, deck: 1, kind: 'key', from: '9A', to: '10A', keyShift: 1 },
    ])
  })

  it('ignores a single misread', () => {
    let log = newScreenLog(0)
    for (const [atMs, title] of [
      [0, 'Talking Body'],
      [1000, 'Talking Body'],
      [2000, 'Ta1king Bodv'],
      [3000, 'Talking Body'],
    ] as const) {
      log = logRead(log, read(atMs, deck({ title })))
    }
    expect(log.changes).toEqual([])
  })

  it('logs a stem turned off', () => {
    let log = newScreenLog(0)
    const noDrums = deck({ stems: { ...ALL_ON, drums: false } })
    for (const [atMs, screen] of [
      [0, deck()],
      [1000, deck()],
      [2000, noDrums],
      [3000, noDrums],
    ] as const) {
      log = logRead(log, read(atMs, screen))
    }
    expect(log.changes).toEqual([{ atMs: 2000, deck: 1, kind: 'stem', stem: 'drums', on: false }])
  })
})

describe('stemPad', () => {
  it('knows sampler pads 5 to 8 as drums, bass, inst and vocal', () => {
    expect(stemPad([0, 0x97, 0x34, 127])).toEqual({ deck: 1, stem: 'drums' })
    expect(stemPad([0, 0x99, 0x37, 127])).toEqual({ deck: 2, stem: 'vocal' })
  })

  it('ignores hot cues, other sampler pads and pad releases', () => {
    expect(stemPad([0, 0x97, 0x04, 127])).toBeNull()
    expect(stemPad([0, 0x97, 0x30, 127])).toBeNull()
    expect(stemPad([0, 0x97, 0x34, 0])).toBeNull()
  })
})

describe('finishScreenLog', () => {
  it('gives each deck its song, start and end, and labels pad and mouse stem changes', () => {
    let log = newScreenLog(0)
    const noDrums = deck({ stems: { ...ALL_ON, drums: false } })
    const noBass = deck({ stems: { ...ALL_ON, drums: false, bass: false } })
    for (const [atMs, screen] of [
      [0, deck()],
      [1000, deck()],
      [2000, noDrums],
      [3000, noDrums],
      [6000, noBass],
      [7000, noBass],
    ] as const) {
      log = logRead(log, read(atMs, screen))
    }
    const moves: RecordedMove[] = [[1500, 0x97, 0x34, 127]] // the drums pad, just before
    const last = read(8000, deck({ elapsedMs: 134_300, stems: noBass.stems }))
    const screen = finishScreenLog(log, last, 8000, moves)

    expect(screen.decks[1]).toEqual({
      title: 'Talking Body',
      artist: 'Tove Lo',
      key: '9A',
      startMs: 126_300,
      endMs: 134_300,
    })
    expect(screen.decks[2].title).toBe('Whisper My Name')
    // The pad change takes the pad's exact time; the mouse change keeps the read's.
    expect(
      screen.changes.map((change) => change.kind === 'stem' && [change.atMs, change.by]),
    ).toEqual([
      [1500, 'pad'],
      [6000, 'mouse'],
    ])
  })
})

describe('parseClock', () => {
  it('reads minutes and seconds, with or without tenths', () => {
    expect(parseClock('2:06')).toBe(126_000)
    expect(parseClock(' 2:06.3 ')).toBe(126_300)
  })

  it('rejects text that is not a position', () => {
    expect(parseClock('2:75')).toBeNull()
    expect(parseClock('two minutes')).toBeNull()
  })
})

describe('describeChange', () => {
  it('says which deck, what changed, and how', () => {
    expect(
      describeChange({ atMs: 0, deck: 1, kind: 'stem', stem: 'drums', on: false, by: 'pad' }),
    ).toBe('Deck 1 · Drums off (FLX4 pad)')
    expect(
      describeChange({ atMs: 0, deck: 2, kind: 'key', from: '10A', to: '11A', keyShift: 1 }),
    ).toBe('Deck 2 · key 10A → 11A (+1)')
  })
})
