import { describe, expect, it } from 'vitest'
import {
  untitledName,
  checkCoverFile,
  checkName,
  coverGradient,
  loadPlaylists,
  MAX_NAME_LENGTH,
  newPlaylist,
  type Playlist,
  PlaylistStorageError,
  savePlaylists,
  type Song,
  songCount,
  transitionAfter,
  withCover,
  withoutSong,
  withSong,
  withSongMoved,
  withTransition,
  withoutTransition,
} from './playlists'

/** An in-memory stand-in for localStorage. */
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

describe('playlist names', () => {
  it('trims spaces', () => {
    expect(checkName('  Friday warmup ')).toEqual({ name: 'Friday warmup' })
  })

  it('rejects a blank name', () => {
    expect(checkName('   ')).toHaveProperty('problem')
  })

  it('rejects a name that is too long', () => {
    expect(checkName('x'.repeat(MAX_NAME_LENGTH + 1))).toHaveProperty('problem')
  })
})

describe('saving playlists', () => {
  it('has no playlists the first time', () => {
    expect(loadPlaylists(memoryStorage())).toEqual([])
  })

  it('keeps saved playlists across a reload, newest first', () => {
    const storage = memoryStorage()
    const older = newPlaylist('Vault', new Date('2026-10-01'), 'a')
    const newer = newPlaylist('Saturday set', new Date('2026-10-20'), 'b')
    savePlaylists(storage, [older, newer])
    expect(loadPlaylists(storage)).toEqual([newer, older])
  })

  it('reports damaged saved data instead of crashing', () => {
    const storage = memoryStorage({ 'b2b.playlists': '{not json' })
    expect(() => loadPlaylists(storage)).toThrow(PlaylistStorageError)
  })

  it('skips saved entries that are not playlists', () => {
    const good = newPlaylist('Good', new Date('2026-10-01'), 'a')
    const storage = memoryStorage({ 'b2b.playlists': JSON.stringify([good, { id: 3 }]) })
    expect(loadPlaylists(storage)).toEqual([good])
  })
})

const song = (url: string): Song => ({
  url,
  source: 'soundcloud',
  name: 'Gecko',
  artists: 'Oliver Heldens',
  addedAt: '2026-10-27T00:00:00.000Z',
})

describe('songs in a playlist', () => {
  const empty = newPlaylist('Saturday set', new Date('2026-10-20'), 'a')

  it('adds songs at the end and keeps them across a reload', () => {
    const storage = memoryStorage()
    const one = 'https://open.spotify.com/track/one'
    const two = 'https://soundcloud.com/someone/two'
    const playlist = withSong(withSong(empty, song(one))!, song(two))!
    savePlaylists(storage, [playlist])
    expect(loadPlaylists(storage)[0].songs.map((saved) => saved.url)).toEqual([one, two])
    expect(songCount(playlist)).toBe('2 songs')
  })

  it('holds each song once', () => {
    expect(withSong(withSong(empty, song('one'))!, song('one'))).toBeNull()
  })

  it('removes a song', () => {
    const playlist = withSong(empty, song('one'))!
    expect(withoutSong(playlist, 'one').songs).toEqual([])
    expect(songCount(withoutSong(playlist, 'one'))).toBe('0 songs')
  })

  it('moves a song to a new position, and not past either end', () => {
    const playlist = withSong(withSong(empty, song('one'))!, song('two'))!
    const urls = (moved: Playlist) => moved.songs.map((saved) => saved.url)
    expect(urls(withSongMoved(playlist, 'two', 0))).toEqual(['two', 'one'])
    expect(urls(withSongMoved(playlist, 'one', 1))).toEqual(['two', 'one'])
    expect(withSongMoved(playlist, 'one', -1)).toBe(playlist)
    expect(withSongMoved(playlist, 'two', 2)).toBe(playlist)
    expect(withSongMoved(playlist, 'one', 0)).toBe(playlist)
    const three = withSong(playlist, song('three'))!
    expect(urls(withSongMoved(three, 'three', 0))).toEqual(['three', 'one', 'two'])
    expect(urls(withSongMoved(three, 'one', 2))).toEqual(['two', 'three', 'one'])
  })

  it('reads playlists saved before songs existed as empty', () => {
    const { songs: _, ...older } = empty
    const storage = memoryStorage({ 'b2b.playlists': JSON.stringify([older]) })
    expect(loadPlaylists(storage)).toEqual([{ ...older, songs: [] } satisfies Playlist])
  })
})

it('gives a playlist the same cover every time', () => {
  expect(coverGradient('abc')).toBe(coverGradient('abc'))
  expect(coverGradient('abc')).not.toBe(coverGradient('abd'))
})

describe('playlist covers', () => {
  const playlist = newPlaylist('Friday warmup', new Date('2026-11-04T12:00:00Z'), 'p1')
  const picture = 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='

  it('keeps a chosen cover after saving and loading again', () => {
    const storage = memoryStorage()
    savePlaylists(storage, [withCover(playlist, picture)])
    expect(loadPlaylists(storage)[0].coverUrl).toBe(picture)
  })

  it('ignores a saved cover that is not a picture', () => {
    const saved = { ...playlist, coverUrl: 'https://example.com/tracker.gif' }
    const storage = memoryStorage({ 'b2b.playlists': JSON.stringify([saved]) })
    expect(loadPlaylists(storage)[0].coverUrl).toBeUndefined()
  })

  it('accepts a picture and turns away other files', () => {
    expect(checkCoverFile({ type: 'image/png', size: 2_000_000 })).toBeNull()
    expect(checkCoverFile({ type: 'application/pdf', size: 1000 })).toMatch(/picture/)
    expect(checkCoverFile({ type: 'image/jpeg', size: 30_000_000 })).toMatch(/MB/)
  })
})

describe('untitledName', () => {
  it('numbers new playlists so their names stay different', () => {
    expect(untitledName([])).toBe('New playlist')
    expect(untitledName([{ name: 'New playlist' }, { name: 'Techno vault' }])).toBe(
      'New playlist 2',
    )
    expect(untitledName([{ name: 'new playlist' }, { name: 'New playlist 2' }])).toBe(
      'New playlist 3',
    )
  })
})

it('drops a saved song whose link is not https, so opening it cannot run code', () => {
  const storage = memoryStorage()
  const sneaky = {
    ...newPlaylist('Set'),
    songs: [
      { url: 'javascript:alert(1)', source: 'spotify', name: 'x', artists: 'y', addedAt: '' },
    ],
  }
  savePlaylists(storage, [sneaky as Playlist])
  expect(loadPlaylists(storage)[0].songs).toEqual([])
})

describe('transitions between songs', () => {
  const song = (url: string): Song => ({
    url,
    source: 'spotify',
    name: url,
    artists: 'Someone',
    addedAt: '2026-12-03T00:00:00.000Z',
  })
  const set: Playlist = { ...newPlaylist('Set'), songs: [song('a'), song('b'), song('c')] }

  it('shows a placed take between its two songs only', () => {
    const placed = withTransition(set, { fromUrl: 'a', toUrl: 'b', takeId: 't1' })
    expect(transitionAfter(placed, 0)?.takeId).toBe('t1')
    expect(transitionAfter(placed, 1)).toBeUndefined()
    expect(transitionAfter(placed, 2)).toBeUndefined() // the last song has nothing after it
  })

  it('replaces the take already between two songs', () => {
    const first = withTransition(set, { fromUrl: 'a', toUrl: 'b', takeId: 't1' })
    const second = withTransition(first, { fromUrl: 'a', toUrl: 'b', takeId: 't2' })
    expect(second.transitions).toEqual([{ fromUrl: 'a', toUrl: 'b', takeId: 't2' }])
    expect(withoutTransition(second, 'a', 'b').transitions).toEqual([])
  })

  it('hides a take whose songs are no longer next to each other, and brings it back', () => {
    const placed = withTransition(set, { fromUrl: 'a', toUrl: 'b', takeId: 't1' })
    const moved = withSongMoved(placed, 'c', 1) // a, c, b
    expect(transitionAfter(moved, 0)).toBeUndefined()
    expect(transitionAfter(withSongMoved(moved, 'c', 2), 0)?.takeId).toBe('t1')
  })

  it('survives saving and loading, dropping damaged entries', () => {
    const placed = withTransition(set, { fromUrl: 'a', toUrl: 'b', takeId: 't1' })
    const storage = memoryStorage()
    savePlaylists(storage, [
      { ...placed, transitions: [...placed.transitions!, { fromUrl: 1 } as never] },
    ])
    expect(loadPlaylists(storage)[0].transitions).toEqual(placed.transitions)
  })
})
