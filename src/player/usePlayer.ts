import { createContext, useContext } from 'react'
import type { Song } from '../playlists/playlists'
import type { Playback, PlaybackControls } from './playback'

export interface PlayerValue {
  current: Song | null
  hasPrevious: boolean
  hasNext: boolean
  /** Plays the song at index, with the rest of the list queued after it. */
  play: (queue: Song[], index: number) => void
  previous: () => void
  next: () => void
  stop: () => void
  /** Where the current song is, once its service's player reports it. */
  playback: Playback | null
  /** Play/pause and seek, once the current song's player is ready. */
  controls: PlaybackControls | null
  /** Whether the current song is playing now (not paused, and its player ready). */
  isPlaying: boolean
  /** For the player bar: what the service's player reports. */
  reportPlayback: (playback: Playback | null) => void
  reportControls: (controls: PlaybackControls | null) => void
}

export const PlayerContext = createContext<PlayerValue | null>(null)

export function usePlayer(): PlayerValue {
  const value = useContext(PlayerContext)
  if (!value) throw new Error('usePlayer must be used inside PlayerProvider')
  return value
}
