import { coverGradient, type Playlist } from './playlists'

function initials(name: string): string {
  const words = name.split(/\s+/).filter(Boolean)
  return words
    .slice(0, 2)
    .map((word) => [...word][0].toUpperCase())
    .join('')
}

/** The playlist's chosen picture, or a square made from its colors and initials. */
export function PlaylistCover({ playlist, size }: { playlist: Playlist; size: 'small' | 'large' }) {
  if (playlist.coverUrl) {
    return (
      <img src={playlist.coverUrl} alt="" className={`playlist-cover playlist-cover-${size}`} />
    )
  }
  return (
    <div
      className={`playlist-cover playlist-cover-${size}`}
      style={{ background: coverGradient(playlist.id) }}
      aria-hidden
    >
      {initials(playlist.name)}
    </div>
  )
}
