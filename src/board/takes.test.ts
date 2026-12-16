import { describe, expect, it } from 'vitest'
import { applyMidiMessage, initialBoard } from './flx4'
import {
  advanceReplay,
  checkReplay,
  checkTakeName,
  keepTake,
  loadTakes,
  newReplay,
  type RecordedMove,
  REPLAY_TOLERANCE_MS,
  replayFrame,
  saveTakes,
  type Take,
  TakeStorageError,
  toMove,
} from './takes'

function memoryStorage(initial: Record<string, string> = {}): Storage {
  const items = new Map(Object.entries(initial))
  return {
    get length() {
      return items.size
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => void items.delete(key),
    setItem: (key, value) => void items.set(key, value),
  }
}

const CROSSFADER_FULL: number[] = [0xb6, 0x1f, 0x7f]
const CROSSFADER_ZERO: number[] = [0xb6, 0x1f, 0x00]

const take = (moves: RecordedMove[]): Take => ({
  startBoard: initialBoard(),
  durationMs: 1000,
  moves,
})

describe('recording the FLX4', () => {
  it('keeps a control move with its time', () => {
    expect(toMove(12.4, CROSSFADER_FULL)).toEqual([12, 0xb6, 0x1f, 0x7f])
  })

  it("skips messages the board wouldn't show", () => {
    expect(toMove(5, [0xf8])).toBeNull()
  })
})

describe('replaying a take', () => {
  const moves: RecordedMove[] = [
    [100, ...CROSSFADER_FULL],
    [500, ...CROSSFADER_ZERO],
  ]

  it('makes each move when its time comes, not before', () => {
    const start = initialBoard()
    const early = advanceReplay(start, moves, 0, 99)
    expect(early.nextMove).toBe(0)
    expect(early.board).toBe(start)

    const middle = advanceReplay(early.board, moves, early.nextMove, 100)
    expect(middle.nextMove).toBe(1)
    expect(middle.board.crossfader).toBe(0x7f << 7)

    const end = advanceReplay(middle.board, moves, middle.nextMove, 2000)
    expect(end.nextMove).toBe(2)
    expect(end.board.crossfader).toBe(0)
  })

  it('ends on the same board the live moves produced', () => {
    const live = applyMidiMessage(
      applyMidiMessage(initialBoard(), CROSSFADER_FULL).board,
      [0xb0, 0x22, 0x41],
    ).board
    const recorded: RecordedMove[] = [
      [0, ...CROSSFADER_FULL],
      [10, 0xb0, 0x22, 0x41],
    ]
    expect(advanceReplay(initialBoard(), recorded, 0, 10).board).toEqual(live)
  })

  it('starts from where the controls were when recording began', () => {
    const startBoard = applyMidiMessage(initialBoard(), CROSSFADER_FULL).board
    expect(advanceReplay(startBoard, [], 0, 0).board.crossfader).toBe(0x7f << 7)
  })
})

describe('keeping takes', () => {
  it('still replays a kept take after a reload', () => {
    const storage = memoryStorage()
    const kept = keepTake(take([[100, ...CROSSFADER_FULL]]), 'Into Gecko', new Date(), 'a')
    saveTakes(storage, [kept])
    const [loaded] = loadTakes(storage)
    expect(loaded).toEqual(kept)
    expect(advanceReplay(loaded.startBoard, loaded.moves, 0, 100).board.crossfader).toBe(0x7f << 7)
  })

  it('lists the newest take first', () => {
    const storage = memoryStorage()
    const older = keepTake(take([]), 'Older', new Date('2026-10-01'), 'a')
    const newer = keepTake(take([]), 'Newer', new Date('2026-10-20'), 'b')
    saveTakes(storage, [older, newer])
    expect(loadTakes(storage).map((kept) => kept.name)).toEqual(['Newer', 'Older'])
  })

  it('reports damaged saved takes and skips entries that are not takes', () => {
    expect(() => loadTakes(memoryStorage({ 'b2b.takes': '{not json' }))).toThrow(TakeStorageError)
    expect(loadTakes(memoryStorage({ 'b2b.takes': '[{"id":3}]' }))).toEqual([])
  })

  it('says when the browser cannot save', () => {
    const full = memoryStorage()
    full.setItem = () => {
      throw new Error('quota')
    }
    expect(() => saveTakes(full, [])).toThrow(TakeStorageError)
  })

  it('needs a name', () => {
    expect(checkTakeName('  Into Gecko ')).toEqual({ name: 'Into Gecko' })
    expect(checkTakeName('   ')).toHaveProperty('problem')
    expect(checkTakeName('x'.repeat(101))).toHaveProperty('problem')
  })
})

describe('checking a replay against its recording', () => {
  const CROSSFADER_HALF: number[] = [0xb6, 0x1f, 0x40]
  const recorded = (moves: RecordedMove[], durationMs = 1000): Take => {
    let endBoard = initialBoard()
    for (const [, ...bytes] of moves) endBoard = applyMidiMessage(endBoard, bytes).board
    return { startBoard: initialBoard(), durationMs, moves, endBoard }
  }

  /** Plays the take frame by frame, as the screen would, and returns the finished replay. */
  function playAtFrames(played: Take, frameTimes: number[]) {
    let replay = newReplay(played)
    for (const elapsedMs of frameTimes) {
      replay = replayFrame(played, replay, elapsedMs)
      if (replay.finished) break
    }
    return replay
  }

  const everyFrame = (durationMs: number) =>
    Array.from({ length: Math.ceil(durationMs / 16.7) + 2 }, (_, frame) => frame * 16.7)

  it('passes when every move plays in order and on time', () => {
    const played = recorded([
      [100, ...CROSSFADER_HALF],
      [500, ...CROSSFADER_FULL],
      [900, ...CROSSFADER_ZERO],
    ])
    const replay = playAtFrames(played, everyFrame(1000))
    expect(replay.finished).toBe(true)
    expect(checkReplay(played, replay.applied, replay.board)).toMatchObject({
      passed: true,
      moves: 3,
    })
  })

  it('still plays the last move when the final frame comes after the end', () => {
    const played = recorded([[990, ...CROSSFADER_FULL]])
    const replay = playAtFrames(played, [0, 985, 1001])
    expect(replay.applied).toHaveLength(1)
    expect(checkReplay(played, replay.applied, replay.board).passed).toBe(true)
  })

  it('names the first move that was skipped', () => {
    const played = recorded([
      [100, ...CROSSFADER_HALF],
      [500, ...CROSSFADER_FULL],
    ])
    const report = checkReplay(played, [{ index: 0, atMs: 100 }], played.endBoard!)
    expect(report).toMatchObject({ passed: false })
    expect(report.passed || report.problem).toMatch(/move 2 of 2.*never played/i)
  })

  it('names the first move that played too late, and by how much', () => {
    const played = recorded([
      [100, ...CROSSFADER_HALF],
      [500, ...CROSSFADER_FULL],
    ])
    const late = 500 + REPLAY_TOLERANCE_MS + 180
    const applied = [
      { index: 0, atMs: 110 },
      { index: 1, atMs: late },
    ]
    const report = checkReplay(played, applied, played.endBoard!)
    expect(report.passed || report.problem).toMatch(/move 2 of 2.*230 ms late/i)
  })

  it('names a move that played out of order', () => {
    const played = recorded([
      [100, ...CROSSFADER_HALF],
      [500, ...CROSSFADER_FULL],
    ])
    const applied = [
      { index: 1, atMs: 500 },
      { index: 0, atMs: 500 },
    ]
    const report = checkReplay(played, applied, played.endBoard!)
    expect(report.passed || report.problem).toMatch(/move 1 of 2.*out of order/i)
  })

  it('says where the board ended differently from the recording', () => {
    const played = recorded([[100, ...CROSSFADER_FULL]])
    const report = checkReplay(played, [{ index: 0, atMs: 100 }], initialBoard())
    expect(report.passed || report.problem).toMatch(/ended.*crossfader/i)
  })

  it('checks takes kept before the end board was saved, without the board check', () => {
    const { endBoard: _, ...older } = recorded([[100, ...CROSSFADER_FULL]])
    const report = checkReplay(older, [{ index: 0, atMs: 100 }], initialBoard())
    expect(report.passed).toBe(true)
  })
})

describe('a kept take after a reload', () => {
  const PAD_ON: number[] = [0x97, 0x00, 0x7f]
  const PAD_OFF: number[] = [0x97, 0x00, 0x00]
  const moves: RecordedMove[] = [
    [120, 0xb6, 0x1f, 0x10],
    [260, 0xb6, 0x1f, 0x40],
    [261, ...PAD_ON],
    [410, ...PAD_OFF],
    [880, ...CROSSFADER_FULL],
  ]
  let endBoard = initialBoard()
  for (const [, ...bytes] of moves) endBoard = applyMidiMessage(endBoard, bytes).board
  const recordedTake: Take = { startBoard: initialBoard(), durationMs: 1000, moves, endBoard }
  const frames = Array.from({ length: 62 }, (_, frame) => frame * 16.7)

  function replayAt(played: Take) {
    let replay = newReplay(played)
    for (const elapsedMs of frames) {
      replay = replayFrame(played, replay, elapsedMs)
      if (replay.finished) break
    }
    return { replay, report: checkReplay(played, replay.applied, replay.board) }
  }

  it('has the same messages, order, timing and end board as before', () => {
    const storage = memoryStorage()
    const kept = keepTake(recordedTake, 'Into Gecko', new Date('2026-11-10T20:00:00Z'), 't1')
    saveTakes(storage, [kept])
    const reloaded = loadTakes(storage)[0] // read back from the saved text, as after a reload

    expect(reloaded.moves).toEqual(recordedTake.moves)
    expect(reloaded.durationMs).toBe(recordedTake.durationMs)
    expect(reloaded.startBoard).toEqual(recordedTake.startBoard)
    expect(reloaded.endBoard).toEqual(recordedTake.endBoard)
  })

  it('replays exactly as it did before the reload', () => {
    const storage = memoryStorage()
    saveTakes(storage, [keepTake(recordedTake, 'Into Gecko', new Date(), 't1')])
    const before = replayAt(recordedTake)
    const after = replayAt(loadTakes(storage)[0])

    expect(after.replay.applied).toEqual(before.replay.applied)
    expect(after.replay.board).toEqual(before.replay.board)
    expect(after.report).toEqual(before.report)
    expect(after.report.passed).toBe(true)
  })
})
