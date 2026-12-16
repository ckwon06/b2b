import { describe, expect, it } from 'vitest'
import { changedPlaylists, imageAtLeast, type SpotifyPlaylist, toPlaylist, toTrack } from './api'

const apiTrack = {
  id: 't1',
  type: 'track',
  name: 'Gecko',
  artists: [{ name: 'Oliver Heldens' }, { name: 'Becky Hill' }],
  album: {
    name: 'Gecko',
    images: [
      { url: 'big.jpg', width: 640 },
      { url: 'small.jpg', width: 64 },
    ],
  },
  duration_ms: 180_000,
  external_urls: { spotify: 'https://open.spotify.com/track/t1' },
}

const apiPlaylist = {
  id: 'p1',
  name: 'Saturday set',
  images: [{ url: 'cover.jpg' }],
  items: { total: 12 },
  snapshot_id: 's1',
  owner: { id: 'alex', display_name: 'Alex' },
  collaborative: false,
  external_urls: { spotify: 'https://open.spotify.com/playlist/p1' },
}

describe('reading Spotify tracks', () => {
  it('keeps the fields b2b shows', () => {
    expect(toTrack(apiTrack)).toEqual({
      id: 't1',
      name: 'Gecko',
      artists: 'Oliver Heldens, Becky Hill',
      album: 'Gecko',
      imageUrl: 'big.jpg',
      durationMs: 180_000,
      spotifyUrl: 'https://open.spotify.com/track/t1',
    })
  })

  it('skips podcast episodes, local files and removed tracks', () => {
    expect(toTrack({ ...apiTrack, type: 'episode' })).toBeNull()
    expect(toTrack({ ...apiTrack, id: null })).toBeNull()
    expect(toTrack(null)).toBeNull()
  })
})

describe('reading Spotify playlists', () => {
  it("reads the song count under either of Spotify's field names", () => {
    expect(toPlaylist(apiPlaylist, 'alex').trackCount).toBe(12)
    const { items: _, ...older } = apiPlaylist
    expect(toPlaylist({ ...older, tracks: { total: 7 } }, 'alex').trackCount).toBe(7)
  })

  it('can read songs only of playlists the user owns or collaborates on', () => {
    expect(toPlaylist(apiPlaylist, 'alex').songsReadable).toBe(true)
    expect(toPlaylist(apiPlaylist, 'friend').songsReadable).toBe(false)
    expect(toPlaylist({ ...apiPlaylist, collaborative: true }, 'friend').songsReadable).toBe(true)
  })
})

describe('noticing changed playlists', () => {
  const playlist = (id: string, snapshotId: string) =>
    ({ ...toPlaylist(apiPlaylist, 'alex'), id, snapshotId }) as SpotifyPlaylist

  it('reports only chosen playlists whose songs changed', () => {
    const before = [playlist('a', '1'), playlist('b', '1'), playlist('c', '1')]
    const after = [playlist('a', '2'), playlist('b', '1'), playlist('c', '2')]
    expect(changedPlaylists(before, after, ['a', 'b'])).toEqual(['a'])
  })

  it('treats a newly chosen playlist as changed', () => {
    expect(changedPlaylists([], [playlist('a', '1')], ['a'])).toEqual(['a'])
  })
})

describe('choosing cover sizes', () => {
  const sizes = [
    { url: '640.jpg', width: 640 },
    { url: '300.jpg', width: 300 },
    { url: '64.jpg', width: 64 },
  ]

  it('picks the smallest cover that is still sharp enough', () => {
    expect(imageAtLeast(sizes, 300)).toBe('300.jpg')
    expect(imageAtLeast(sizes, 400)).toBe('640.jpg')
  })

  it('falls back to the largest cover when none is big enough', () => {
    expect(imageAtLeast(sizes, 1000)).toBe('640.jpg')
  })

  it('treats a cover without a width as large', () => {
    expect(imageAtLeast([{ url: 'mosaic.jpg', width: null }], 400)).toBe('mosaic.jpg')
    expect(imageAtLeast(null, 400)).toBeUndefined()
  })

  it('regression: track art is no longer the 64-pixel thumbnail', () => {
    expect(toTrack(apiTrack)?.imageUrl).toBe('big.jpg')
  })
})
