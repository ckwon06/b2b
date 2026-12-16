import { Link, useParams } from 'react-router'
import { TrackList } from './TrackList'
import { useSpotify } from './useSpotify'
import '../playlists/PlaylistPage.css'
import { BlurIn } from '../layout/BlurIn'

function Message({ title, body }: { title: string; body: string }) {
  return (
    <div className="empty-state">
      <p className="empty-title">{title}</p>
      <p>{body}</p>
      <Link to="/home" className="button-primary">
        Back to home
      </Link>
    </div>
  )
}

/** The songs of Liked Songs (no id) or of one Spotify playlist. */
export function SpotifyTracksPage() {
  const { playlistId } = useParams()
  const spotify = useSpotify()

  if (spotify.status === 'loading') {
    return <p className="notice notice-waiting">Loading your Spotify library…</p>
  }
  if (spotify.status !== 'connected') {
    return <Message title="Spotify isn't connected" body="Connect Spotify from the home page." />
  }

  const playlist = spotify.playlists.find((candidate) => candidate.id === playlistId)
  if (playlistId && !playlist) {
    return <Message title="Playlist not found" body="It may have been removed in Spotify." />
  }
  const tracks = playlist ? spotify.tracksByPlaylist[playlist.id] : spotify.liked

  return (
    <article>
      <header className="playlist-header">
        <div className="playlist-header-cover">
          {playlist?.imageUrl ? (
            <img src={playlist.imageUrl} alt="" className="playlist-cover playlist-cover-large" />
          ) : (
            <div className="playlist-cover playlist-cover-large spotify-liked-cover" aria-hidden>
              ♥
            </div>
          )}
        </div>
        <div>
          <p className="playlist-kind">Spotify playlist</p>
          <BlurIn as="h1" text={playlist?.name ?? 'Liked Songs'} plain />
          <p className="playlist-meta">
            {playlist
              ? `By ${playlist.ownerName} · ${playlist.trackCount} songs · `
              : 'Your 50 most recent likes · '}
            <a
              href={playlist?.spotifyUrl ?? 'https://open.spotify.com/collection/tracks'}
              target="_blank"
              rel="noreferrer"
            >
              Open in Spotify
            </a>
          </p>
        </div>
      </header>

      {playlist && !playlist.songsReadable ? (
        <div className="empty-state">
          <p className="empty-title">Spotify won't share these songs</p>
          <p>Spotify only lets apps read playlists you made or collaborate on.</p>
        </div>
      ) : !tracks ? (
        <p className="notice notice-waiting">Loading songs…</p>
      ) : tracks.length === 0 ? (
        <div className="empty-state">
          <p className="empty-title">No songs yet</p>
          <p>Add songs in Spotify and they show up here within a minute.</p>
        </div>
      ) : (
        <TrackList tracks={tracks} />
      )}
    </article>
  )
}
