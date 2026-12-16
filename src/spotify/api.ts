/**
 * The parts of the Spotify Web API b2b reads, and the shapes it keeps.
 *
 * Since February 2026, Spotify only returns the songs of playlists the user
 * owns or collaborates on (GET /playlists/{id}/items). Recommendations and
 * Spotify-made playlists such as Daily Mixes are closed to new apps, so the
 * user's own top tracks and recently played stand in for "the algorithm".
 */

import { refreshTokens, type SpotifyTokens } from './auth'

const API_URL = 'https://api.spotify.com/v1'
const PAGE_SIZE = 50
const MAX_RETRY_WAIT_SECONDS = 10

export interface Track {
  id: string
  name: string
  artists: string
  album: string
  imageUrl?: string
  durationMs: number
  spotifyUrl: string
}

export interface SpotifyPlaylist {
  id: string
  name: string
  imageUrl?: string
  trackCount: number
  snapshotId: string // changes whenever the playlist's songs change
  ownerName: string
  songsReadable: boolean // Spotify shares songs only for playlists the user owns or collaborates on
  spotifyUrl: string
}

export interface SpotifyProfile {
  id: string
  displayName: string
}

export class SpotifyApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

// Only the fields b2b reads from Spotify's JSON.
interface ApiImage {
  url: string
  width?: number | null
}
interface ApiTrack {
  id: string | null
  type?: string
  name: string
  artists: { name: string }[]
  album: { name: string; images: ApiImage[] }
  duration_ms: number
  external_urls: { spotify: string }
}
interface ApiPlaylist {
  id: string
  name: string
  images: ApiImage[] | null
  items?: { total: number }
  tracks?: { total: number } // the name before February 2026
  snapshot_id: string
  owner: { id: string; display_name: string | null }
  collaborative: boolean
  external_urls: { spotify: string }
}
interface Page<T> {
  items: T[]
  next: string | null
  total?: number
}

// Covers are drawn up to about 200 CSS pixels wide, which is 400 real pixels
// on a Retina screen. Spotify sends album covers at 64, 300 and 640 pixels.
const TRACK_ART_MIN_WIDTH = 300
const PLAYLIST_ART_MIN_WIDTH = 400

/** The smallest image at least minWidth wide, or the largest if none is. */
export function imageAtLeast(images: ApiImage[] | null, minWidth: number): string | undefined {
  if (!images || images.length === 0) return undefined
  // Images without a width (such as some playlist covers) are taken as large.
  const width = (image: ApiImage) => image.width ?? Infinity
  const bySize = [...images].sort((a, b) => width(a) - width(b))
  return (bySize.find((image) => width(image) >= minWidth) ?? bySize.at(-1))?.url
}

export function toTrack(track: ApiTrack | null | undefined): Track | null {
  if (!track || !track.id || (track.type && track.type !== 'track')) return null
  return {
    id: track.id,
    name: track.name,
    artists: track.artists.map((artist) => artist.name).join(', '),
    album: track.album.name,
    imageUrl: imageAtLeast(track.album.images, TRACK_ART_MIN_WIDTH),
    durationMs: track.duration_ms,
    spotifyUrl: track.external_urls.spotify,
  }
}

export function toPlaylist(playlist: ApiPlaylist, userId: string): SpotifyPlaylist {
  return {
    id: playlist.id,
    name: playlist.name,
    imageUrl: imageAtLeast(playlist.images, PLAYLIST_ART_MIN_WIDTH),
    trackCount: (playlist.items ?? playlist.tracks)?.total ?? 0,
    snapshotId: playlist.snapshot_id,
    ownerName: playlist.owner.display_name ?? playlist.owner.id,
    songsReadable: playlist.owner.id === userId || playlist.collaborative,
    spotifyUrl: playlist.external_urls.spotify,
  }
}

type PlaylistEntry = { item?: ApiTrack | null; track?: ApiTrack | null }

function tracksOf(entries: PlaylistEntry[]): Track[] {
  return entries.flatMap((entry) => toTrack(entry.item ?? entry.track) ?? [])
}

function messageFor(status: number): string {
  if (status === 401) return 'Your Spotify sign-in ran out. Connect Spotify again.'
  if (status === 403) {
    return (
      "This Spotify account isn't on b2b's list of users yet. The app's owner adds it in " +
      'the Spotify developer dashboard, under User Management.'
    )
  }
  if (status === 404) return "Spotify couldn't find that."
  if (status === 429) return 'Spotify is getting too many requests. Try again in a minute.'
  return `Spotify had a problem (${status}). Try again in a minute.`
}

const wait = (seconds: number) => new Promise((resolve) => setTimeout(resolve, seconds * 1000))

/** Signed-in requests to the Spotify Web API, refreshing the sign-in when it runs out. */
export class SpotifyClient {
  private tokens: SpotifyTokens
  private readonly clientId: string

  constructor(clientId: string, tokens: SpotifyTokens) {
    this.clientId = clientId
    this.tokens = tokens
  }

  private async get<T>(pathOrUrl: string, retried = false): Promise<T> {
    if (Date.now() >= this.tokens.expiresAt) {
      this.tokens = await refreshTokens(this.clientId, this.tokens)
    }
    const url = pathOrUrl.startsWith('https://') ? pathOrUrl : API_URL + pathOrUrl
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${this.tokens.accessToken}` },
    })
    if (response.ok) return response.json()
    if (!retried && response.status === 401) {
      this.tokens = await refreshTokens(this.clientId, this.tokens)
      return this.get(pathOrUrl, true)
    }
    if (!retried && response.status === 429) {
      const seconds = Number(response.headers.get('Retry-After')) || 1
      await wait(Math.min(seconds, MAX_RETRY_WAIT_SECONDS))
      return this.get(pathOrUrl, true)
    }
    throw new SpotifyApiError(response.status, messageFor(response.status))
  }

  /** Every item, and the total Spotify reported on the first page. */
  private async allPages<T>(path: string): Promise<{ items: T[]; total: number }> {
    const items: T[] = []
    let total: number | undefined
    let next: string | null = path
    while (next) {
      const page: Page<T> = await this.get(next)
      items.push(...page.items)
      total ??= page.total
      next = page.next
    }
    return { items, total: total ?? items.length }
  }

  async profile(): Promise<SpotifyProfile> {
    const me = await this.get<{ id: string; display_name: string | null }>('/me')
    return { id: me.id, displayName: me.display_name ?? me.id }
  }

  /**
   * The playlists in the user's library, and how many Spotify says there are.
   * The two can differ when Spotify holds some back from the app.
   */
  async playlists(userId: string): Promise<{ playlists: SpotifyPlaylist[]; reported: number }> {
    const { items, total } = await this.allPages<ApiPlaylist | null>(
      `/me/playlists?limit=${PAGE_SIZE}`,
    )
    const playlists = items.flatMap((playlist) => (playlist ? [toPlaylist(playlist, userId)] : []))
    return { playlists, reported: total }
  }

  async playlistTracks(playlistId: string): Promise<Track[]> {
    const path = `/playlists/${encodeURIComponent(playlistId)}/items?limit=${PAGE_SIZE}`
    return tracksOf((await this.allPages<PlaylistEntry>(path)).items)
  }

  async track(trackId: string): Promise<Track> {
    const track = toTrack(await this.get<ApiTrack>(`/tracks/${encodeURIComponent(trackId)}`))
    if (!track) throw new Error("That Spotify link isn't a song b2b can add.")
    return track
  }

  /**
   * The same recording on Spotify: by its ISRC code when there is one, which
   * names one exact recording, otherwise by title and artist. Null if Spotify
   * doesn't have it.
   */
  async findTrack(song: { isrc?: string; title: string; artist: string }): Promise<Track | null> {
    const query = song.isrc
      ? `isrc:${song.isrc}`
      : `track:${song.title.replace(/"/g, '')} artist:${song.artist.replace(/"/g, '')}`
    const found = await this.get<{ tracks: Page<ApiTrack> }>(
      `/search?type=track&limit=1&q=${encodeURIComponent(query)}`,
    )
    const track = toTrack(found.tracks.items[0])
    if (track || !song.isrc) return track
    return this.findTrack({ title: song.title, artist: song.artist })
  }

  /** The most recently liked songs, newest first. */
  async likedTracks(limit = PAGE_SIZE): Promise<Track[]> {
    return tracksOf((await this.get<Page<{ track: ApiTrack }>>(`/me/tracks?limit=${limit}`)).items)
  }

  async topTracks(): Promise<Track[]> {
    const page = await this.get<Page<ApiTrack>>('/me/top/tracks?limit=20&time_range=short_term')
    return page.items.flatMap((track) => toTrack(track) ?? [])
  }

  async recentlyPlayed(): Promise<Track[]> {
    const page = await this.get<Page<{ track: ApiTrack }>>('/me/player/recently-played?limit=20')
    return tracksOf(page.items)
  }
}

/** The ids of chosen playlists whose songs changed since the last check. */
export function changedPlaylists(
  before: SpotifyPlaylist[],
  after: SpotifyPlaylist[],
  chosenIds: string[],
): string[] {
  const snapshots = new Map(before.map((playlist) => [playlist.id, playlist.snapshotId]))
  return after
    .filter((playlist) => chosenIds.includes(playlist.id))
    .filter((playlist) => snapshots.get(playlist.id) !== playlist.snapshotId)
    .map((playlist) => playlist.id)
}
