import { useEffect, useState } from 'react'
import type { Playlist } from '../playlists/playlists'
import { usePlaylists } from '../playlists/usePlaylists'
import { findMusicInfo } from './findMusicInfo'

// Shared across renders and pages: the song being looked at now, and songs to leave
// alone until a retry (nothing to try yet, or the last try failed).
const working = new Set<string>()
const skipped = new Set<string>()

/**
 * Finds tempo and key for the playlist's songs that don't have them yet, one at
 * a time, and saves each result on its song.
 */
export function useMusicInfo(playlist: Playlist | undefined) {
  const { changeSong } = usePlaylists()
  const [, setFinished] = useState(0) // counts finished songs, to draw the page again
  const [problem, setProblem] = useState<string | null>(null)
  // Songs where nothing was found get one more look per visit, since b2b's lookups improve.
  const nextSong = playlist?.songs.find(
    (song) =>
      (!song.musicInfo || song.musicInfo.from === 'none') &&
      !working.has(song.url) &&
      !skipped.has(song.url),
  )
  // The song being looked at, or the one about to be.
  const checking =
    playlist?.songs.find((song) => working.has(song.url))?.url ?? nextSong?.url ?? null

  useEffect(() => {
    if (!playlist || !nextSong || working.size > 0) return
    working.add(nextSong.url)
    findMusicInfo(nextSong)
      .then((musicInfo) => {
        if (musicInfo) changeSong(playlist.id, nextSong.url, { musicInfo })
        if (!musicInfo || musicInfo.from === 'none') skipped.add(nextSong.url)
      })
      .catch((error: Error) => {
        skipped.add(nextSong.url)
        setProblem(`Couldn't find the tempo and key of “${nextSong.name}”. ${error.message}`)
      })
      .finally(() => {
        working.delete(nextSong.url)
        setFinished((count) => count + 1)
      })
  }, [playlist, nextSong, changeSong])

  const retry = () => {
    skipped.clear()
    setProblem(null)
  }
  return { checking, problem, retry }
}
