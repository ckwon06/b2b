import { type CSSProperties, type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { CheckIcon, PlusIcon } from '../layout/Icons'
import type { Track } from '../spotify/api'
import { PlaylistCover } from './PlaylistCover'
import { type Song, songFromSpotify } from './playlists'
import { usePlaylists } from './usePlaylists'
import './AddToPlaylist.css'

const MESSAGE_MS = 2500

/** A "+" button that adds a Spotify song to one of the user's b2b playlists. */
export function AddToPlaylist({ track }: { track: Track }) {
  return <AddSongToPlaylist name={track.name} getSong={() => songFromSpotify(track)} />
}

interface AddSongProps {
  name: string // the song's name, for the button's label
  /** The song to add, worked out when a playlist is picked; throws an Error with a message for the user. */
  getSong: () => Song | Promise<Song>
  /** Shown in the menu instead of the playlists when the song can't be added yet. */
  blocked?: ReactNode
}

/**
 * A "+" button that adds a song to one of the user's b2b playlists.
 *
 * The menu is a popover, so it sits above scrolling rows instead of being cut
 * off by them, and closes on Escape or a click elsewhere.
 */
export function AddSongToPlaylist({ name, getSong, blocked }: AddSongProps) {
  const { playlists, addSong } = usePlaylists()
  const [adding, setAdding] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const menu = useRef<HTMLDivElement>(null)
  const menuId = useId()
  // Ties the menu's position to its own button.
  const anchor = { '--anchor': `--add-${menuId.replace(/[^\w-]/g, '')}` } as CSSProperties

  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(null), MESSAGE_MS)
    return () => clearTimeout(timer)
  }, [message])

  const choose = async (playlistId: string, playlistName: string) => {
    menu.current?.hidePopover()
    setAdding(true)
    setMessage('Adding…')
    try {
      const added = addSong(playlistId, await getSong())
      setMessage(added ? `Added to ${playlistName}` : `Already in ${playlistName}`)
    } catch (error) {
      setMessage((error as Error).message)
    } finally {
      setAdding(false)
    }
  }

  return (
    <span className="add-to-playlist" style={anchor}>
      <button
        className="plus-button add-button"
        popoverTarget={menuId}
        disabled={adding}
        aria-label={`Add ${name} to a playlist`}
        title="Add to playlist"
      >
        {message?.startsWith('Added') ? <CheckIcon /> : <PlusIcon />}
      </button>
      <div id={menuId} ref={menu} popover="auto" className="add-menu">
        <p className="add-menu-title">Add to playlist</p>
        {blocked ? (
          <div className="add-menu-empty">{blocked}</div>
        ) : playlists.length === 0 ? (
          <p className="add-menu-empty">
            No b2b playlists yet. <Link to="/home">Make one on the home page.</Link>
          </p>
        ) : (
          <ul>
            {playlists.map((playlist) => (
              <li key={playlist.id}>
                <button onClick={() => choose(playlist.id, playlist.name)}>
                  <PlaylistCover playlist={playlist} size="small" />
                  <span>{playlist.name}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <span className="add-message" role="status">
        {message}
      </span>
    </span>
  )
}
