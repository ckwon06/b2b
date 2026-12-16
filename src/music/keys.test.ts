import { describe, expect, it } from 'vitest'
import { camelot, classicName, formatKey, parseKey } from './keys'

describe('musical keys', () => {
  it('reads key names written in the usual ways', () => {
    expect(parseKey('Am')).toEqual({ pitch: 9, mode: 'minor' })
    expect(parseKey('E♭m')).toEqual({ pitch: 3, mode: 'minor' })
    expect(parseKey('Ebm')).toEqual({ pitch: 3, mode: 'minor' })
    expect(parseKey('F#')).toEqual({ pitch: 6, mode: 'major' })
    expect(parseKey('Bb minor')).toEqual({ pitch: 10, mode: 'minor' })
    expect(parseKey('C major')).toEqual({ pitch: 0, mode: 'major' })
    expect(parseKey('Cb')).toEqual({ pitch: 11, mode: 'major' })
    expect(parseKey('not a key')).toBeNull()
  })

  it('places keys on the Camelot wheel like rekordbox does', () => {
    const wheel: [string, string][] = [
      ['C', '8B'],
      ['Am', '8A'],
      ['G', '9B'],
      ['Em', '9A'],
      ['F', '7B'],
      ['Dm', '7A'],
      ['B', '1B'],
      ['G#m', '1A'],
      ['Db', '3B'],
      ['Bbm', '3A'],
      ['E', '12B'],
      ['C#m', '12A'],
    ]
    for (const [name, position] of wheel) expect(camelot(parseKey(name)!)).toBe(position)
  })

  it('writes keys in either notation', () => {
    const fMinor = parseKey('Fm')!
    expect(formatKey(fMinor, 'camelot')).toBe('4A')
    expect(formatKey(fMinor, 'classic')).toBe('Fm')
    expect(classicName(parseKey('G#m')!)).toBe('G♯m')
    expect(classicName(parseKey('Ab')!)).toBe('A♭')
  })
})
