import { type ReactNode, useEffect, useEffectEvent, useRef, useState } from 'react'
import { supabase } from '../auth/supabase'
import { useAccount } from '../auth/useAccount'
import {
  CloudPlaylistsError,
  type CloudRow,
  fetchCloudPlaylists,
  mergePlaylists,
  saveCloudPlaylists,
} from './cloudPlaylists'
import {
  loadPlaylists,
  newPlaylist,
  type Playlist,
  savePlaylists,
  type Song,
  type Transition,
  withCover,
  withoutSong,
  withSong,
  withSongChanged,
  withSongMoved,
  withTransition,
  withoutTransition,
} from './playlists'
import { PlaylistsContext } from './usePlaylists'

function initialPlaylists(): { playlists: Playlist[]; loadError: string | null } {
  try {
    return { playlists: loadPlaylists(localStorage), loadError: null }
  } catch (error) {
    return { playlists: [], loadError: (error as Error).message }
  }
}

/** What to tell the user when their account couldn't be reached. */
function syncProblemFrom(error: unknown): string {
  const what =
    error instanceof CloudPlaylistsError ? error.message : "Your account couldn't be reached."
  return `${what} They're still saved in this browser.`
}

export function PlaylistsProvider({ children }: { children: ReactNode }) {
  const [{ playlists, loadError }, setState] = useState(initialPlaylists)
  // Every change starts from the last saved playlists, not the ones from the last render,
  // so a change that finishes later (like a song's tempo and key) can't undo another.
  const saved = useRef(playlists)

  // Signed in, the playlists also live in the account, so they follow the user to any browser.
  const { status, account } = useAccount()
  const owner = status === 'signedIn' && account ? account.id : null
  const syncedOwner = useRef<string | null>(null) // whose account this browser has caught up with
  const [syncProblem, setSyncProblem] = useState<string | null>(null)

  const keepLocally = (updated: Playlist[]) => {
    savePlaylists(localStorage, updated)
    saved.current = updated
    setState({ playlists: updated, loadError })
  }

  const sync = (task: Promise<void>) =>
    task.then(
      () => setSyncProblem(null),
      (error: unknown) => setSyncProblem(syncProblemFrom(error)),
    )

  /** Puts the account's playlists with this browser's; returns what the account lacks. */
  const catchUp = useEffectEvent((ownerId: string, rows: CloudRow[]) => {
    const { playlists: merged, upload } = mergePlaylists(saved.current, rows)
    keepLocally(merged)
    syncedOwner.current = ownerId
    return upload
  })

  // On sign-in (and on each visit while signed in), bring in the account's playlists and send up
  // the ones only this browser has, so both end up with everything.
  useEffect(() => {
    if (!supabase || !owner) {
      syncedOwner.current = null
      return
    }
    const client = supabase
    let current = true
    fetchCloudPlaylists(client)
      .then((rows) => (current ? saveCloudPlaylists(client, owner, catchUp(owner, rows)) : null))
      .then(
        () => current && setSyncProblem(null),
        (error: unknown) => current && setSyncProblem(syncProblemFrom(error)),
      )
    return () => {
      current = false
    }
  }, [owner])

  const save = (updated: Playlist[]) => {
    const before = new Map(saved.current.map((playlist) => [playlist.id, playlist]))
    const now = new Date().toISOString()
    const stamped = updated.map((playlist) =>
      before.get(playlist.id) === playlist ? playlist : { ...playlist, updatedAt: now },
    )
    keepLocally(stamped)
    if (supabase && owner && syncedOwner.current === owner) {
      const changed = stamped.filter((playlist) => before.get(playlist.id) !== playlist)
      const kept = new Set(stamped.map((playlist) => playlist.id))
      const deleted = [...before.keys()].filter((id) => !kept.has(id))
      void sync(saveCloudPlaylists(supabase, owner, changed, deleted))
    }
  }

  const createPlaylist = (name: string) => {
    const playlist = newPlaylist(name)
    save([playlist, ...saved.current])
    return playlist
  }

  /** Saves a copy of a playlist someone shared, as a new playlist of this user's. */
  const importPlaylist = (shared: Playlist) => {
    const playlist: Playlist = {
      ...shared,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    }
    save([playlist, ...saved.current])
    return playlist
  }

  const addSong = (playlistId: string, song: Song) => {
    const playlist = saved.current.find((candidate) => candidate.id === playlistId)
    const updated = playlist && withSong(playlist, song)
    if (!updated) return false
    save(saved.current.map((candidate) => (candidate.id === playlistId ? updated : candidate)))
    return true
  }

  const update = (playlistId: string, change: (playlist: Playlist) => Playlist) => {
    save(
      saved.current.map((candidate) =>
        candidate.id === playlistId ? change(candidate) : candidate,
      ),
    )
  }

  const removeSong = (playlistId: string, url: string) => {
    update(playlistId, (playlist) => withoutSong(playlist, url))
  }

  const changeSong = (playlistId: string, url: string, change: Partial<Song>) => {
    update(playlistId, (playlist) => withSongChanged(playlist, url, change))
  }

  const moveSong = (playlistId: string, url: string, to: number) => {
    update(playlistId, (playlist) => withSongMoved(playlist, url, to))
  }

  const renamePlaylist = (playlistId: string, name: string) => {
    update(playlistId, (playlist) => ({ ...playlist, name }))
  }

  const setCover = (playlistId: string, coverUrl: string) => {
    update(playlistId, (playlist) => withCover(playlist, coverUrl))
  }

  const placeTransition = (playlistId: string, transition: Transition) => {
    update(playlistId, (playlist) => withTransition(playlist, transition))
  }

  const removeTransition = (playlistId: string, fromUrl: string, toUrl: string) => {
    update(playlistId, (playlist) => withoutTransition(playlist, fromUrl, toUrl))
  }

  const deletePlaylist = (playlistId: string) => {
    save(saved.current.filter((candidate) => candidate.id !== playlistId))
  }

  return (
    <PlaylistsContext
      value={{
        playlists,
        loadError,
        syncProblem,
        createPlaylist,
        importPlaylist,
        addSong,
        removeSong,
        changeSong,
        moveSong,
        renamePlaylist,
        setCover,
        placeTransition,
        removeTransition,
        deletePlaylist,
      }}
    >
      {children}
    </PlaylistsContext>
  )
}
