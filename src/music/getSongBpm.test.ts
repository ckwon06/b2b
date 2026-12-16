import { describe, expect, it } from 'vitest'
import type { Song } from '../playlists/playlists'
import { lookUpMusicInfo, plainTitle } from './getSongBpm'

const song: Song = {
  url: 'https://open.spotify.com/track/1',
  source: 'spotify',
  name: 'Stereo Love - Original',
  artists: 'Edward Maya, Vika Jigulina',
  addedAt: '2026-10-28T00:00:00.000Z',
}

/** A stand-in for GetSongBPM that answers each endpoint with the given body. */
function api(bodies: Record<string, unknown>) {
  const asked: string[] = []
  const fetchJson = async (input: string | URL | Request) => {
    const url = new URL(String(input))
    asked.push(url.pathname + url.search)
    return Response.json(bodies[url.pathname] ?? {})
  }
  return { asked, fetchJson: fetchJson as typeof fetch }
}

describe('looking up tempo and key', () => {
  it('searches by the plain title and the first artist', async () => {
    const { asked, fetchJson } = api({ '/search/': { search: { error: 'no result' } } })
    expect(await lookUpMusicInfo(song, 'key', fetchJson)).toBeNull()
    expect(new URLSearchParams(asked[0].split('?')[1]).get('lookup')).toBe(
      'song:Stereo Love artist:Edward Maya',
    )
  })

  it('reads the tempo and key of the matching artist', async () => {
    const { fetchJson } = api({
      '/search/': {
        search: [
          { id: 'x', title: 'Stereo Love', tempo: '90', key_of: 'C', artist: { name: 'Someone' } },
          {
            id: 'y',
            title: 'Stereo Love',
            tempo: '127',
            key_of: 'F♯m',
            artist: { name: 'Edward Maya' },
          },
        ],
      },
    })
    expect(await lookUpMusicInfo(song, 'key', fetchJson)).toEqual({
      from: 'GetSongBPM',
      bpm: 127,
      key: { pitch: 6, mode: 'minor' },
    })
  })

  it('asks for the song itself when the search leaves out its tempo', async () => {
    const { asked, fetchJson } = api({
      '/search/': { search: [{ id: 'y', title: 'Stereo Love', artist: { name: 'Edward Maya' } }] },
      '/song/': { song: { id: 'y', tempo: '64', key_of: 'Am' } },
    })
    expect(await lookUpMusicInfo(song, 'key', fetchJson)).toEqual({
      from: 'GetSongBPM',
      bpm: 128, // half-time readings are doubled, as DJs count them
      key: { pitch: 9, mode: 'minor' },
    })
    expect(asked[1]).toContain('/song/')
  })

  it('strips the extras streaming services add to titles', () => {
    expect(plainTitle('Gecko (Official Music Video) [4K]')).toBe('Gecko')
    expect(plainTitle('Losing It - Extended Mix')).toBe('Losing It')
    expect(plainTitle('Places feat. Ellie Goulding')).toBe('Places')
  })
})
