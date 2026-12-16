import { describe, expect, it } from 'vitest'
import { justFinished, type Playback } from './playback'

const playing = (positionMs: number): Playback => ({
  paused: false,
  positionMs,
  durationMs: 30_000,
})
const paused = (positionMs: number): Playback => ({ paused: true, positionMs, durationMs: 30_000 })

describe('justFinished', () => {
  it('sees a song that paused at its end', () => {
    expect(justFinished(playing(29_200), paused(30_000))).toBe(true)
  })

  it('sees a song that ended and jumped back to the start', () => {
    expect(justFinished(playing(29_600), paused(0))).toBe(true)
  })

  it('sees a song that reached its end but still says it is playing', () => {
    expect(justFinished(playing(29_196), playing(30_000))).toBe(true)
    expect(justFinished(playing(30_000), playing(30_000))).toBe(false) // only once
  })

  it('ignores the user pausing partway through', () => {
    expect(justFinished(playing(12_000), paused(12_000))).toBe(false)
    expect(justFinished(playing(12_000), playing(13_000))).toBe(false)
  })

  it('ignores a pause before anything played', () => {
    expect(justFinished(paused(0), paused(0))).toBe(false)
    expect(justFinished(playing(0), { paused: true, positionMs: 0, durationMs: 0 })).toBe(false)
  })
})
