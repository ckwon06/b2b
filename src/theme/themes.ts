/**
 * The looks b2b can wear. Each theme is a set of CSS variables in themes.css,
 * picked by the data-theme attribute on <html>, and remembered in this browser.
 */

export type ThemeId = 'studio' | 'ibiza' | 'house-party' | 'club'

export interface Theme {
  id: ThemeId
  name: string
  vibe: string // one line under the name on the Themes page
  swatches: [string, string, string] // background, surface, accent, for the preview
}

export const THEMES: Theme[] = [
  {
    id: 'studio',
    name: 'Studio',
    vibe: 'Dark and focused, like a streaming app at 2 a.m.',
    swatches: ['#0b0b0d', '#232328', '#ff4d6d'],
  },
  {
    id: 'ibiza',
    name: 'Ibiza',
    vibe: 'An old travel poster: cream paper, red lips, sun on the sea.',
    swatches: ['#ece4d4', '#f6f1e6', '#d7261e'],
  },
  {
    id: 'house-party',
    name: 'House Party',
    vibe: 'Purple lights, loud colors, nobody is going home.',
    swatches: ['#1b0b33', '#3a1a6b', '#ffd23f'],
  },
  {
    id: 'club',
    name: 'Club',
    vibe: 'Pitch black, sharp edges, neon on the decks.',
    swatches: ['#000000', '#0d0f12', '#00f0ff'],
  },
]

export const DEFAULT_THEME: ThemeId = 'studio'
const STORAGE_KEY = 'b2b.theme'

function isThemeId(value: unknown): value is ThemeId {
  return THEMES.some((theme) => theme.id === value)
}

/** The saved theme, or the default if none is saved or this browser blocks saved data. */
export function loadTheme(storage: Storage): ThemeId {
  try {
    const saved = storage.getItem(STORAGE_KEY)
    return isThemeId(saved) ? saved : DEFAULT_THEME
  } catch {
    return DEFAULT_THEME
  }
}

/** Saves the theme; returns false if this browser blocks saved data. */
export function saveTheme(storage: Storage, id: ThemeId): boolean {
  try {
    storage.setItem(STORAGE_KEY, id)
    return true
  } catch {
    return false
  }
}

export function applyTheme(id: ThemeId, root: HTMLElement = document.documentElement) {
  root.dataset.theme = id
}
