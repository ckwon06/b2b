import { useCallback, useEffect, useMemo, useState } from 'react'
import { usePlaylists } from '../playlists/usePlaylists'
import { useSpotify } from '../spotify/useSpotify'
import { STARTER_SEEDS, type Seed, tasteFromLibrary, type Tune, withoutKnown } from './ids'

const NO_CONNECTION = "Couldn't dig up new tunes. Check your internet connection."

export type IdsState =
  { status: 'loading' } | { status: 'failed'; problem: string } | { status: 'ready'; tunes: Tune[] }

/** New tunes picked from the user's b2b playlists and Spotify listening, minus songs they have. */
export function useIds() {
  const { playlists } = usePlaylists()
  const spotify = useSpotify()
  const [state, setState] = useState<IdsState>({ status: 'loading' })
  const [refreshes, setRefreshes] = useState(0)

  const playlistSongs = useMemo(() => playlists.flatMap((playlist) => playlist.songs), [playlists])
  const spotifyPlaylists = useMemo(
    () => Object.values(spotify.tracksByPlaylist).flat(),
    [spotify.tracksByPlaylist],
  )
  const seeds: Seed[] = useMemo(
    () =>
      tasteFromLibrary({
        playlistSongs,
        top: spotify.top,
        recent: spotify.recent,
        liked: spotify.liked,
        spotifyPlaylists,
      }),
    [playlistSongs, spotify.top, spotify.recent, spotify.liked, spotifyPlaylists],
  )
  const seedQuery = JSON.stringify(seeds.map((seed) => [seed.name, seed.weight]))
  const waitingForSpotify = spotify.status === 'loading'

  useEffect(() => {
    if (waitingForSpotify) return
    const controller = new AbortController()
    fetch(`/api/ids?seeds=${encodeURIComponent(seedQuery)}`, { signal: controller.signal })
      .then((response) => response.json())
      .then((body: { tunes?: Tune[]; error?: string }) => {
        setState(
          Array.isArray(body.tunes)
            ? { status: 'ready', tunes: body.tunes }
            : { status: 'failed', problem: body.error ?? NO_CONNECTION },
        )
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: 'failed', problem: NO_CONNECTION })
      })
    return () => controller.abort()
  }, [seedQuery, waitingForSpotify, refreshes])

  const known = useMemo(
    () => [
      ...playlistSongs,
      ...spotify.liked,
      ...spotify.top,
      ...spotify.recent,
      ...spotifyPlaylists,
    ],
    [playlistSongs, spotify.liked, spotify.top, spotify.recent, spotifyPlaylists],
  )
  const shown: IdsState =
    state.status === 'ready' ? { status: 'ready', tunes: withoutKnown(state.tunes, known) } : state

  const refresh = useCallback(() => {
    setState({ status: 'loading' })
    setRefreshes((count) => count + 1)
  }, [])

  return { state: shown, seeds, isStarter: seeds === STARTER_SEEDS, refresh }
}
