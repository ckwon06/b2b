import { createContext, useContext } from 'react'
import type { Playlist, Song, Transition } from './playlists'

export interface PlaylistsValue {
  playlists: Playlist[]
  loadError: string | null
  /** Why the playlists couldn't be saved to or loaded from the account, if they couldn't. */
  syncProblem: string | null
  /** Saves a new playlist and returns it; throws PlaylistStorageError if saving fails. */
  createPlaylist: (name: string) => Playlist
  /** Saves a copy of a shared playlist with a new id and returns it; throws PlaylistStorageError. */
  importPlaylist: (shared: Playlist) => Playlist
  /** Adds the song at the end; false if the playlist already has it. Throws PlaylistStorageError. */
  addSong: (playlistId: string, song: Song) => boolean
  removeSong: (playlistId: string, url: string) => void
  changeSong: (playlistId: string, url: string, change: Partial<Song>) => void
  /** Moves the song to position `to`, counting from 0. */
  moveSong: (playlistId: string, url: string, to: number) => void
  /** Throws PlaylistStorageError if saving fails. */
  renamePlaylist: (playlistId: string, name: string) => void
  /** Throws PlaylistStorageError if saving fails, such as when the browser's storage is full. */
  setCover: (playlistId: string, coverUrl: string) => void
  /** Puts a kept take between two songs. Throws PlaylistStorageError if saving fails. */
  placeTransition: (playlistId: string, transition: Transition) => void
  removeTransition: (playlistId: string, fromUrl: string, toUrl: string) => void
  deletePlaylist: (playlistId: string) => void
}

export const PlaylistsContext = createContext<PlaylistsValue | null>(null)

export function usePlaylists(): PlaylistsValue {
  const value = useContext(PlaylistsContext)
  if (!value) throw new Error('usePlaylists must be used inside PlaylistsProvider')
  return value
}
