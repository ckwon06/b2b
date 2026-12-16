/**
 * Musical keys, written the way DJs read them: Camelot (8A, 8B…), as in
 * rekordbox, or classic names (Am, C…). The chosen notation is remembered.
 */

export interface MusicalKey {
  pitch: number // the tonic, 0 = C … 11 = B
  mode: 'major' | 'minor'
}

export type KeyNotation = 'camelot' | 'classic'

const PITCHES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const MAJOR_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B']
const MINOR_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B']

/** Reads "Am", "E♭m", "F#", "Bb minor", "C major" and the like; null if it isn't a key. */
export function parseKey(raw: string): MusicalKey | null {
  const match = raw.trim().match(/^([A-Ga-g])\s*([#♯b♭]?)\s*(m|min|minor|maj|major)?$/)
  if (!match) return null
  const [, letter, accidental, quality] = match
  const shift = accidental === '#' || accidental === '♯' ? 1 : accidental ? -1 : 0
  return {
    pitch: (PITCHES[letter.toUpperCase()] + shift + 12) % 12,
    mode: quality === 'm' || quality?.startsWith('min') ? 'minor' : 'major',
  }
}

/** The key's place on the Camelot wheel: a number 1–12, A for minor and B for major. */
export function camelot(key: MusicalKey): string {
  // Each step clockwise on the wheel is a fifth up; C major is 8B and A minor is 8A.
  const major = key.mode === 'major' ? key.pitch : (key.pitch + 3) % 12
  return `${((major * 7 + 7) % 12) + 1}${key.mode === 'minor' ? 'A' : 'B'}`
}

export function classicName(key: MusicalKey): string {
  return key.mode === 'minor' ? `${MINOR_NAMES[key.pitch]}m` : MAJOR_NAMES[key.pitch]
}

export function formatKey(key: MusicalKey, notation: KeyNotation): string {
  return notation === 'camelot' ? camelot(key) : classicName(key)
}

const NOTATION_KEY = 'b2b.keyNotation'

export function loadNotation(storage: Storage): KeyNotation {
  try {
    return storage.getItem(NOTATION_KEY) === 'classic' ? 'classic' : 'camelot'
  } catch {
    return 'camelot'
  }
}

export function saveNotation(storage: Storage, notation: KeyNotation) {
  try {
    storage.setItem(NOTATION_KEY, notation)
  } catch {
    // Blocked storage only means the choice resets on reload.
  }
}
