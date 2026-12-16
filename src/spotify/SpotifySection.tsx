import { useState } from 'react'
import { Link } from 'react-router'
import type { SpotifyPlaylist } from './api'
import { TrackShelf } from './TrackList'
import { useSpotify } from './useSpotify'
import './Spotify.css'
import { BlurIn } from '../layout/BlurIn'

const syncedFormat = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' })

function PlaylistPicker({ onDone }: { onDone: () => void }) {
  const { playlists, playlistsReported, chosenIds, choosePlaylists } = useSpotify()
  const [selected, setSelected] = useState(new Set(chosenIds))

  const toggle = (id: string) => {
    const next = new Set(selected)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelected(next)
  }

  return (
    <div className="playlist-picker" role="group" aria-label="Choose Spotify playlists">
      <p className="picker-intro">Tick the Spotify playlists to bring into b2b.</p>
      {playlists.length === 0 ? (
        <p className="spotify-hint">
          {playlistsReported > 0
            ? `Spotify says your library has ${playlistsReported} playlists, but it didn't send any to b2b.`
            : 'Spotify sent b2b no playlists (it reported 0 in your library).'}
        </p>
      ) : (
        <ul>
          {playlists.map((playlist) => (
            <li key={playlist.id}>
              <label className="picker-row">
                <input
                  type="checkbox"
                  checked={selected.has(playlist.id)}
                  onChange={() => toggle(playlist.id)}
                />
                <span className="picker-name">{playlist.name}</span>
                <span className="picker-meta">
                  {playlist.songsReadable
                    ? `${playlist.trackCount} songs`
                    : `by ${playlist.ownerName} · Spotify won't share its songs`}
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
      <div className="picker-actions">
        <button
          className="button-primary"
          onClick={() => {
            choosePlaylists([...selected])
            onDone()
          }}
        >
          Save
        </button>
        <button className="button-secondary" onClick={onDone}>
          Cancel
        </button>
      </div>
    </div>
  )
}

function SpotifyTile({
  to,
  name,
  meta,
  playlist,
}: {
  to: string
  name: string
  meta: string
  playlist?: SpotifyPlaylist
}) {
  return (
    <li>
      <Link to={to} className="playlist-card">
        {playlist?.imageUrl ? (
          <img src={playlist.imageUrl} alt="" className="playlist-cover playlist-cover-large" />
        ) : (
          <div className="playlist-cover playlist-cover-large spotify-liked-cover" aria-hidden>
            ♥
          </div>
        )}
        <span className="playlist-card-name">{name}</span>
        <span className="playlist-card-meta">{meta}</span>
      </Link>
    </li>
  )
}

/** The home page's Spotify area: connect, or the synced library. */
export function SpotifySection() {
  const spotify = useSpotify()
  const [picking, setPicking] = useState(false)

  if (spotify.status === 'notConfigured') {
    return (
      <section className="spotify-section">
        <BlurIn text="Spotify" />
        <p className="notice notice-waiting">
          Spotify isn't set up for this copy of b2b yet: it needs a Spotify app's Client ID in
          .env.local (see the README).
        </p>
      </section>
    )
  }

  if (spotify.status === 'disconnected') {
    return (
      <section className="spotify-section spotify-connect">
        <div>
          <BlurIn text="~Bring ~in your Spotify library" />
          <p>
            See your playlists, Liked Songs, top tracks and recently played here, kept up to date.
            b2b only reads your library; it never changes anything in Spotify.
          </p>
        </div>
        <button className="button-spotify" onClick={spotify.connect}>
          Connect Spotify
        </button>
      </section>
    )
  }

  if (spotify.status === 'loading') {
    return (
      <section className="spotify-section">
        <BlurIn text="Spotify" />
        <p className="notice notice-waiting">Loading your Spotify library…</p>
      </section>
    )
  }

  if (spotify.status === 'error') {
    return (
      <section className="spotify-section">
        <BlurIn text="Spotify" />
        <p className="notice notice-error" role="alert">
          {spotify.error}
        </p>
        <div className="picker-actions">
          <button className="button-primary" onClick={() => location.reload()}>
            Try again
          </button>
          <button className="button-secondary" onClick={spotify.disconnect}>
            Disconnect Spotify
          </button>
        </div>
      </section>
    )
  }

  const chosen = spotify.playlists.filter((playlist) => spotify.chosenIds.includes(playlist.id))
  return (
    <section className="spotify-section" aria-labelledby="from-spotify">
      <div className="section-heading">
        <div>
          <p className="eyebrow">// Synced</p>
          <BlurIn id="from-spotify" text="~From Spotify" />
          <p className="spotify-account">
            Connected as {spotify.profile?.displayName}
            {spotify.lastSynced && <> · Synced at {syncedFormat.format(spotify.lastSynced)}</>}
          </p>
        </div>
        <div className="picker-actions">
          {!picking && (
            <button className="button-primary" onClick={() => setPicking(true)}>
              Choose playlists
            </button>
          )}
          <button className="button-secondary" onClick={spotify.disconnect}>
            Disconnect
          </button>
        </div>
      </div>

      {picking && <PlaylistPicker onDone={() => setPicking(false)} />}

      <ul className="playlist-grid">
        <SpotifyTile
          to="/spotify/liked"
          name="Liked Songs"
          meta={`Spotify · ${spotify.liked.length} recent`}
        />
        {chosen.map((playlist) => (
          <SpotifyTile
            key={playlist.id}
            to={`/spotify/playlists/${playlist.id}`}
            name={playlist.name}
            meta={`Spotify · ${playlist.trackCount} songs`}
            playlist={playlist}
          />
        ))}
      </ul>
      {chosen.length === 0 && !picking && (
        <p className="spotify-hint">
          Choose which of your Spotify playlists to bring into b2b with <b>Choose playlists</b>.
        </p>
      )}

      <TrackShelf title="Your top tracks lately" tracks={spotify.top} />
      <TrackShelf title="Recently played" tracks={spotify.recent} />
    </section>
  )
}
