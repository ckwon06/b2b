/**
 * Playlists (sets or vaults of songs), saved in this browser's localStorage.
 *
 * Saving is local until accounts exist; then these move to a shared database.
 */

import type { MusicInfo } from '../music/musicInfo'
import type { Track } from '../spotify/api'

export type SongSource = 'spotify' | 'soundcloud' | 'youtube'

export const SOURCE_NAMES: Record<SongSource, string> = {
  spotify: 'Spotify',
  soundcloud: 'SoundCloud',
  youtube: 'YouTube',
}

/** A song in a b2b playlist: a link to it on Spotify, SoundCloud or YouTube, and what to show for it. */
export interface Song {
  url: string // the song's page on its service; a playlist holds each url once
  source: SongSource
  name: string
  artists: string
  imageUrl?: string
  durationMs?: number
  addedAt: string // ISO 8601
  musicInfo?: MusicInfo // tempo and key, once b2b has looked for them
}

export interface Playlist {
  id: string
  name: string
  createdAt: string // ISO 8601
  updatedAt?: string // ISO 8601, the last change; decides which copy wins between browsers
  songs: Song[] // in the order they were added
  coverUrl?: string // a picture chosen from the user's device, as a data: URL
  transitions?: Transition[] // recorded takes placed between two of its songs
}

/**
 * A kept take placed between two songs, like the marks between songs in Spotify's Mix.
 * It belongs to the pair, so it shows only while the two songs are next to each other.
 */
export interface Transition {
  fromUrl: string
  toUrl: string
  takeId: string
}

export const MAX_NAME_LENGTH = 100
export const MAX_COVER_FILE_MB = 20
const COVER_DATA_URL = /^data:image\/(jpeg|png|webp);base64,/
const STORAGE_KEY = 'b2b.playlists'

export class PlaylistStorageError extends Error {}

/** The trimmed name, or a message saying what is wrong with it. */
export function checkName(raw: string): { name: string } | { problem: string } {
  const name = raw.trim()
  if (name.length === 0) return { problem: 'Give the playlist a name.' }
  if (name.length > MAX_NAME_LENGTH) {
    return { problem: `Keep the name under ${MAX_NAME_LENGTH} characters.` }
  }
  return { name }
}

/** A name for a playlist made with the sidebar's +: "New playlist", then "New playlist 2" and so on. */
export function untitledName(playlists: Pick<Playlist, 'name'>[]): string {
  const taken = new Set(playlists.map((playlist) => playlist.name.toLowerCase()))
  let number = 1
  const name = () => (number === 1 ? 'New playlist' : `New playlist ${number}`)
  while (taken.has(name().toLowerCase())) number += 1
  return name()
}

export function newPlaylist(
  name: string,
  now = new Date(),
  id: string = crypto.randomUUID(),
): Playlist {
  return { id, name, createdAt: now.toISOString(), songs: [] }
}

export function songFromSpotify(track: Track, now = new Date()): Song {
  return {
    url: track.spotifyUrl,
    source: 'spotify',
    name: track.name,
    artists: track.artists,
    imageUrl: track.imageUrl,
    durationMs: track.durationMs,
    addedAt: now.toISOString(),
  }
}

/** The playlist with the song added at the end, or null if it already has that song. */
export function withSong(playlist: Playlist, song: Song): Playlist | null {
  if (playlist.songs.some((existing) => existing.url === song.url)) return null
  return { ...playlist, songs: [...playlist.songs, song] }
}

export function withSongChanged(playlist: Playlist, url: string, change: Partial<Song>): Playlist {
  return {
    ...playlist,
    songs: playlist.songs.map((song) => (song.url === url ? { ...song, ...change } : song)),
  }
}

export function withoutSong(playlist: Playlist, url: string): Playlist {
  return { ...playlist, songs: playlist.songs.filter((song) => song.url !== url) }
}

/** The playlist with the song moved to position `to` (counting from 0), the rest shifting to make room. */
export function withSongMoved(playlist: Playlist, url: string, to: number): Playlist {
  const from = playlist.songs.findIndex((song) => song.url === url)
  if (from === -1 || to < 0 || to >= playlist.songs.length || to === from) return playlist
  const songs = [...playlist.songs]
  const [moved] = songs.splice(from, 1)
  songs.splice(to, 0, moved)
  return { ...playlist, songs }
}

/** The transition from the song at `index` into the next one, if one is placed there. */
export function transitionAfter(playlist: Playlist, index: number): Transition | undefined {
  const from = playlist.songs[index]
  const to = playlist.songs[index + 1]
  if (!from || !to) return undefined
  return playlist.transitions?.find(
    (transition) => transition.fromUrl === from.url && transition.toUrl === to.url,
  )
}

/** The playlist with the take placed between the two songs, replacing any take already there. */
export function withTransition(playlist: Playlist, transition: Transition): Playlist {
  const cleared = withoutTransition(playlist, transition.fromUrl, transition.toUrl)
  return { ...cleared, transitions: [...(cleared.transitions ?? []), transition] }
}

export function withoutTransition(playlist: Playlist, fromUrl: string, toUrl: string): Playlist {
  return {
    ...playlist,
    transitions: (playlist.transitions ?? []).filter(
      (transition) => transition.fromUrl !== fromUrl || transition.toUrl !== toUrl,
    ),
  }
}

/** Null if the file can be a cover, or a message saying why it can't. */
export function checkCoverFile(file: { type: string; size: number }): string | null {
  if (!file.type.startsWith('image/')) return 'Choose a picture, such as a JPEG or PNG.'
  if (file.size > MAX_COVER_FILE_MB * 1024 * 1024) {
    return `That picture is over ${MAX_COVER_FILE_MB} MB. Choose a smaller one.`
  }
  return null
}

export function withCover(playlist: Playlist, coverUrl: string): Playlist {
  return { ...playlist, coverUrl }
}

function isSong(value: unknown): value is Song {
  if (typeof value !== 'object' || value === null) return false
  const { url, source, name, artists } = value as Record<string, unknown>
  return (
    typeof url === 'string' &&
    url.startsWith('https://') && // a link the page will open, so never javascript: or the like
    (source === 'spotify' || source === 'soundcloud' || source === 'youtube') &&
    typeof name === 'string' &&
    typeof artists === 'string'
  )
}

function isTransition(value: unknown): value is Transition {
  if (typeof value !== 'object' || value === null) return false
  const { fromUrl, toUrl, takeId } = value as Record<string, unknown>
  return typeof fromUrl === 'string' && typeof toUrl === 'string' && typeof takeId === 'string'
}

/** A saved or shared playlist, or null if the entry isn't one. Playlists saved before songs existed get none. */
export function parsePlaylist(value: unknown): Playlist | null {
  if (typeof value !== 'object' || value === null) return null
  const { id, name, createdAt, updatedAt, songs, coverUrl, transitions } = value as Record<
    string,
    unknown
  >
  if (typeof id !== 'string' || typeof name !== 'string' || typeof createdAt !== 'string') {
    return null
  }
  const playlist: Playlist = {
    id,
    name,
    createdAt,
    songs: Array.isArray(songs) ? songs.filter(isSong) : [],
  }
  if (typeof updatedAt === 'string') playlist.updatedAt = updatedAt
  if (Array.isArray(transitions)) playlist.transitions = transitions.filter(isTransition)
  // Only a picture saved by b2b itself, never a link to somewhere else.
  if (typeof coverUrl === 'string' && COVER_DATA_URL.test(coverUrl)) playlist.coverUrl = coverUrl
  return playlist
}

/** Saved playlists, newest first. Throws PlaylistStorageError if they can't be read. */
export function loadPlaylists(storage: Storage): Playlist[] {
  let saved: string | null
  try {
    saved = storage.getItem(STORAGE_KEY)
  } catch {
    throw new PlaylistStorageError('This browser is blocking saved data for b2b.')
  }
  if (saved === null) return []
  let parsed: unknown
  try {
    parsed = JSON.parse(saved)
  } catch {
    throw new PlaylistStorageError('The saved playlists are damaged and could not be read.')
  }
  if (!Array.isArray(parsed)) {
    throw new PlaylistStorageError('The saved playlists are damaged and could not be read.')
  }
  return parsed
    .flatMap((entry) => parsePlaylist(entry) ?? [])
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export function savePlaylists(storage: Storage, playlists: Playlist[]) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(playlists))
  } catch {
    throw new PlaylistStorageError("The playlist couldn't be saved in this browser.")
  }
}

export function songCount(playlist: Playlist): string {
  return playlist.songs.length === 1 ? '1 song' : `${playlist.songs.length} songs`
}

/** A cover gradient picked from the playlist's id, so each keeps its own colors. */
export function coverGradient(id: string): string {
  let hash = 0
  for (const character of id) hash = (hash * 31 + character.charCodeAt(0)) >>> 0
  const hue = hash % 360
  return `linear-gradient(135deg, hsl(${hue} 70% 55%), hsl(${(hue + 50) % 360} 65% 30%))`
}
