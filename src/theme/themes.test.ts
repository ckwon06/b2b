import { describe, expect, it } from 'vitest'
import { applyTheme, DEFAULT_THEME, loadTheme, saveTheme, THEMES } from './themes'

function memoryStorage(): Storage {
  const items = new Map<string, string>()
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

const blockedStorage = {
  getItem: () => {
    throw new Error('blocked')
  },
  setItem: () => {
    throw new Error('blocked')
  },
} as unknown as Storage

describe('themes', () => {
  it('offers Ibiza, House Party and Club alongside the default', () => {
    expect(THEMES.map((theme) => theme.name)).toEqual(['Studio', 'Ibiza', 'House Party', 'Club'])
  })

  it('remembers the chosen theme across a reload', () => {
    const storage = memoryStorage()
    expect(saveTheme(storage, 'club')).toBe(true)
    expect(loadTheme(storage)).toBe('club')
  })

  it('falls back to the default for nothing saved, an unknown theme, or blocked storage', () => {
    const storage = memoryStorage()
    expect(loadTheme(storage)).toBe(DEFAULT_THEME)
    storage.setItem('b2b.theme', 'disco')
    expect(loadTheme(storage)).toBe(DEFAULT_THEME)
    expect(loadTheme(blockedStorage)).toBe(DEFAULT_THEME)
    expect(saveTheme(blockedStorage, 'ibiza')).toBe(false)
  })

  it('puts the theme on the page root, where the stylesheet reads it', () => {
    const root = { dataset: {} } as HTMLElement
    applyTheme('house-party', root)
    expect(root.dataset.theme).toBe('house-party')
  })
})
