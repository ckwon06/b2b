/**
 * Looking up a song's tempo and key on GetSongBPM (getsongbpm.com/api), by
 * artist and title. Its free API needs a key in .env.local (see README) and
 * asks apps to link back to it, which the playlist page does.
 */

import type { Song } from '../playlists/playlists'
import { parseKey } from './keys'
import { djTempo, type MusicInfo } from './musicInfo'
import { plainTitle } from './titles'

export { plainTitle }

const API = 'https://api.getsong.co'

interface FoundSong {
  id?: string
  title?: string
  tempo?: string | number
  key_of?: string
  artist?: { name?: string }
}

const same = (a = '', b = '') =>
  a.toLowerCase().includes(b.toLowerCase()) || b.toLowerCase().includes(a.toLowerCase())

function infoFrom(found: FoundSong): MusicInfo | null {
  const tempo = Number(found.tempo)
  const key = found.key_of ? parseKey(found.key_of) : null
  if (!tempo && !key) return null
  return { from: 'GetSongBPM', bpm: tempo ? djTempo(tempo) : undefined, key: key ?? undefined }
}

async function getJson(url: string, fetchJson: typeof fetch): Promise<Record<string, unknown>> {
  const response = await fetchJson(url)
  if (response.status === 401) throw new Error('GetSongBPM refused the API key in .env.local.')
  if (!response.ok) throw new Error(`GetSongBPM had a problem (${response.status}).`)
  return response.json()
}

/** The song's tempo and key from GetSongBPM, or null if it doesn't have them. Throws if it can't be reached. */
export async function lookUpMusicInfo(
  song: Song,
  apiKey: string,
  fetchJson: typeof fetch = fetch,
): Promise<MusicInfo | null> {
  const firstArtist = song.artists.split(/,|&| x | vs\.? /i)[0].trim()
  const lookup = `song:${plainTitle(song.name)} artist:${firstArtist}`
  const params = new URLSearchParams({ api_key: apiKey, type: 'both', lookup })
  const result = await getJson(`${API}/search/?${params}`, fetchJson)
  // A search with no results answers {"search": {"error": "no result"}} instead of a list.
  const matches = Array.isArray(result.search) ? (result.search as FoundSong[]) : []
  const match = matches.find((found) => same(found.artist?.name, firstArtist)) ?? null
  if (!match) return null

  const info = infoFrom(match)
  if (info || !match.id) return info
  const details = await getJson(
    `${API}/song/?${new URLSearchParams({ api_key: apiKey, id: match.id })}`,
    fetchJson,
  )
  return infoFrom((details.song ?? {}) as FoundSong)
}
