import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { changedPlaylists, SpotifyClient, type SpotifyPlaylist } from './api'
import { forgetTokens, loadTokens, SPOTIFY_CLIENT_ID, startSignIn } from './auth'
import { SpotifyContext, type SpotifyValue } from './useSpotify'

// Spotify has no way to tell an app that a playlist changed, so b2b checks
// every minute while it is open, and again whenever the tab comes back into view.
const SYNC_INTERVAL_MS = 60_000
const CHOSEN_KEY = 'b2b.spotify.chosenPlaylists'

type Library = Pick<
  SpotifyValue,
  | 'profile'
  | 'playlists'
  | 'playlistsReported'
  | 'liked'
  | 'top'
  | 'recent'
  | 'tracksByPlaylist'
  | 'lastSynced'
>
const EMPTY_LIBRARY: Library = {
  profile: null,
  playlists: [],
  playlistsReported: 0,
  liked: [],
  top: [],
  recent: [],
  tracksByPlaylist: {},
  lastSynced: null,
}

function loadChosenIds(): string[] {
  try {
    return JSON.parse(localStorage.getItem(CHOSEN_KEY) ?? '[]')
  } catch {
    return []
  }
}

function initialStatus(): SpotifyValue['status'] {
  if (!SPOTIFY_CLIENT_ID) return 'notConfigured'
  return loadTokens() ? 'loading' : 'disconnected'
}

async function fetchTracks(client: SpotifyClient, playlists: SpotifyPlaylist[], ids: string[]) {
  const readable = playlists.filter(
    (playlist) => ids.includes(playlist.id) && playlist.songsReadable,
  )
  const tracks = await Promise.all(readable.map((playlist) => client.playlistTracks(playlist.id)))
  return Object.fromEntries(readable.map((playlist, index) => [playlist.id, tracks[index]]))
}

export function SpotifyProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState(initialStatus)
  const [error, setError] = useState<string | null>(null)
  const [library, setLibrary] = useState<Library>(EMPTY_LIBRARY)
  const [chosenIds, setChosenIds] = useState(loadChosenIds)
  const client = useRef<SpotifyClient | null>(null)
  // The latest values, for the sync timer, which outlives renders.
  const latest = useRef({ library, chosenIds })
  useEffect(() => {
    latest.current = { library, chosenIds }
  }, [library, chosenIds])

  const fail = useCallback((reason: unknown) => {
    setError(reason instanceof Error ? reason.message : 'Something went wrong talking to Spotify.')
    setStatus('error')
  }, [])

  /** Reads everything once; later syncs only re-read what changed. */
  const loadEverything = useCallback(async (spotify: SpotifyClient) => {
    const profile = await spotify.profile()
    const [{ playlists, reported }, liked, top, recent] = await Promise.all([
      spotify.playlists(profile.id),
      spotify.likedTracks(),
      spotify.topTracks(),
      spotify.recentlyPlayed(),
    ])
    const tracksByPlaylist = await fetchTracks(spotify, playlists, latest.current.chosenIds)
    setLibrary({
      profile,
      playlists,
      playlistsReported: reported,
      liked,
      top,
      recent,
      tracksByPlaylist,
      lastSynced: new Date(),
    })
    setStatus('connected')
    setError(null)
  }, [])

  const sync = useCallback(async () => {
    const spotify = client.current
    const { library: before, chosenIds: ids } = latest.current
    if (!spotify || !before.profile) return
    const [{ playlists, reported }, liked] = await Promise.all([
      spotify.playlists(before.profile.id),
      spotify.likedTracks(),
    ])
    const changed = changedPlaylists(before.playlists, playlists, ids)
    const tracks = await fetchTracks(spotify, playlists, changed)
    setLibrary((current) => ({
      ...current,
      playlists,
      playlistsReported: reported,
      liked,
      tracksByPlaylist: { ...current.tracksByPlaylist, ...tracks },
      lastSynced: new Date(),
    }))
  }, [])

  useEffect(() => {
    const tokens = loadTokens()
    if (!SPOTIFY_CLIENT_ID || !tokens) return
    const spotify = new SpotifyClient(SPOTIFY_CLIENT_ID, tokens)
    client.current = spotify
    loadEverything(spotify).catch(fail)

    const syncQuietly = () => {
      if (document.visibilityState === 'visible') sync().catch(fail)
    }
    const timer = setInterval(syncQuietly, SYNC_INTERVAL_MS)
    document.addEventListener('visibilitychange', syncQuietly)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', syncQuietly)
    }
  }, [loadEverything, sync, fail])

  const connect = () => {
    if (!SPOTIFY_CLIENT_ID) return
    // Spotify accepts 127.0.0.1 as a local address but not localhost.
    if (location.hostname === 'localhost') {
      location.assign(location.href.replace('//localhost', '//127.0.0.1'))
      return
    }
    startSignIn(SPOTIFY_CLIENT_ID).catch(fail)
  }

  const disconnect = () => {
    forgetTokens()
    client.current = null
    setLibrary(EMPTY_LIBRARY)
    setError(null)
    setStatus('disconnected')
  }

  const choosePlaylists = (ids: string[]) => {
    localStorage.setItem(CHOSEN_KEY, JSON.stringify(ids))
    setChosenIds(ids)
    const spotify = client.current
    const added = ids.filter((id) => !(id in library.tracksByPlaylist))
    if (!spotify || added.length === 0) return
    fetchTracks(spotify, library.playlists, added)
      .then((tracks) =>
        setLibrary((current) => ({
          ...current,
          tracksByPlaylist: { ...current.tracksByPlaylist, ...tracks },
        })),
      )
      .catch(fail)
  }

  const fetchTrack = async (trackId: string) => {
    if (!client.current) throw new Error('Connect Spotify on the home page to add Spotify links.')
    return client.current.track(trackId)
  }

  const findTrack = async (song: { isrc?: string; title: string; artist: string }) => {
    if (!client.current) throw new Error('Connect Spotify on the home page first.')
    return client.current.findTrack(song)
  }

  return (
    <SpotifyContext
      value={{
        status,
        error,
        ...library,
        chosenIds,
        connect,
        disconnect,
        choosePlaylists,
        fetchTrack,
        findTrack,
      }}
    >
      {children}
    </SpotifyContext>
  )
}
