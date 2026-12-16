import { type ReactNode, useState } from 'react'
import type { Song } from '../playlists/playlists'
import type { Playback, PlaybackControls } from './playback'
import { PlayerContext } from './usePlayer'

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [{ queue, index }, setState] = useState<{ queue: Song[]; index: number }>({
    queue: [],
    index: 0,
  })

  const [playback, setPlayback] = useState<Playback | null>(null)
  const [controls, setControls] = useState<PlaybackControls | null>(null)

  const moveTo = (target: number) => {
    if (target >= 0 && target < queue.length) setState({ queue, index: target })
  }

  return (
    <PlayerContext
      value={{
        current: queue[index] ?? null,
        hasPrevious: index > 0,
        hasNext: index < queue.length - 1,
        play: (songs, start) => setState({ queue: songs, index: start }),
        previous: () => moveTo(index - 1),
        next: () => moveTo(index + 1),
        stop: () => setState({ queue: [], index: 0 }),
        playback,
        controls,
        isPlaying: controls !== null && playback?.paused === false,
        reportPlayback: setPlayback,
        reportControls: (ready) => {
          setControls(ready)
          if (!ready) setPlayback(null) // the song changed or the player closed
        },
      }}
    >
      {children}
    </PlayerContext>
  )
}
