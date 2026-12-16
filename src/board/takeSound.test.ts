import { describe, expect, it } from 'vitest'
import { replayTimeFromSound, soundFormat, soundIsDue } from './takeSound'

describe('replayTimeFromSound', () => {
  it('follows the sound, shifted by when it began', () => {
    expect(replayTimeFromSound(2, 40, 0)).toBe(2040)
  })

  it('holds the board still while a sound that began early catches up', () => {
    // the sound began 120 ms before the moves, so its first 120 ms come before the take
    expect(replayTimeFromSound(0.05, -120, 300)).toBe(300)
  })
})

describe('soundIsDue', () => {
  it('waits for a sound that began after recording started', () => {
    expect(soundIsDue(20, 60)).toBe(false)
    expect(soundIsDue(60, 60)).toBe(true)
  })

  it('starts a sound that began before recording right away', () => {
    expect(soundIsDue(0, -80)).toBe(true)
  })
})

describe('soundFormat', () => {
  it('prefers webm with opus', () => {
    expect(soundFormat(() => true)).toBe('audio/webm;codecs=opus')
  })

  it('falls back to mp4, or nothing', () => {
    expect(soundFormat((type) => type === 'audio/mp4')).toBe('audio/mp4')
    expect(soundFormat(() => false)).toBeUndefined()
  })
})
