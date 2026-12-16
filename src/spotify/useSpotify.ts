import { createContext, useContext } from 'react'
import type { SpotifyPlaylist, SpotifyProfile, Track } from './api'

export type SpotifyStatus = 'notConfigured' | 'disconnected' | 'loading' | 'connected' | 'error'

export interface SpotifyValue {
  status: SpotifyStatus
  error: string | null
  profile: SpotifyProfile | null
  playlists: SpotifyPlaylist[] // every playlist in the user's Spotify library
  playlistsReported: number // how many Spotify says there are, even if it sent fewer
  chosenIds: string[] // the ones the user chose to bring into b2b
  liked: Track[]
  top: Track[]
  recent: Track[]
  tracksByPlaylist: Record<string, Track[]>
  lastSynced: Date | null
  connect: () => void
  disconnect: () => void
  choosePlaylists: (ids: string[]) => void
  /** Looks up one song; throws an Error with a message for the user if it can't. */
  fetchTrack: (trackId: string) => Promise<Track>
  /** The same song on Spotify, found by its ISRC code or its title and artist, or null. */
  findTrack: (song: { isrc?: string; title: string; artist: string }) => Promise<Track | null>
}

export const SpotifyContext = createContext<SpotifyValue | null>(null)

export function useSpotify(): SpotifyValue {
  const value = useContext(SpotifyContext)
  if (!value) throw new Error('useSpotify must be used inside SpotifyProvider')
  return value
}
