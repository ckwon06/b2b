import { describe, expect, it } from 'vitest'
import { headlineWords } from './headline'

describe('headlineWords', () => {
  it('marks words written with a leading ~ as grey', () => {
    expect(headlineWords('~Your playlists')).toEqual([
      { word: 'Your', muted: true },
      { word: 'playlists', muted: false },
    ])
  })

  it('ignores extra spaces', () => {
    expect(headlineWords('  wanna   ~b2b? ')).toEqual([
      { word: 'wanna', muted: false },
      { word: 'b2b?', muted: true },
    ])
  })
})
