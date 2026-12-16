import type { MouseEvent, ReactNode } from 'react'
import { PauseIcon, PlayIcon } from '../layout/Icons'
import { AddToPlaylist } from '../playlists/AddToPlaylist'
import { songFromSpotify } from '../playlists/playlists'
import { formatTime } from '../player/time'
import { usePlayer } from '../player/usePlayer'
import type { Track } from './api'
import './Spotify.css'

interface TrackRowProps {
  number: number
  name: string
  artists: string
  detail: string // the album, or when the song was added
  badge?: ReactNode // shown before the artists, such as where the song came from
  extra?: ReactNode // more cells after the detail, such as tempo and key
  url: string
  imageUrl?: string
  durationMs?: number
  action: ReactNode // a button at the end of the row
  openLabel: string // where the small ↗ link goes, as in "Open on Spotify"
  playing: boolean
  onPlay: () => void
  after?: ReactNode // something in the gap below the row, such as a transition into the next song
}

/** One song as a numbered row. Clicking it plays the song; the small ↗ opens it on its service. */
export function TrackRow({
  number,
  name,
  artists,
  detail,
  badge,
  extra,
  url,
  imageUrl,
  durationMs,
  action,
  openLabel,
  playing,
  onPlay,
  after,
}: TrackRowProps) {
  const player = usePlayer()
  // The song already in the player pauses or carries on instead of starting over.
  const playOrToggle = () => (playing && player.controls ? player.controls.toggle() : onPlay())
  const pauseShown = playing && player.isPlaying
  // The row's own buttons and links do their own thing; anywhere else plays the song.
  const playFromRow = (event: MouseEvent) => {
    if (!(event.target as HTMLElement).closest('button, a')) playOrToggle()
  }
  return (
    <li className={playing ? 'track-row track-row-playing' : 'track-row'} onClick={playFromRow}>
      <button
        className="track-number"
        onClick={playOrToggle}
        aria-label={`${pauseShown ? 'Pause' : 'Play'} ${name}`}
      >
        {playing ? (
          <span className="track-number-now">
            {pauseShown ? <PauseIcon size={12} /> : <PlayIcon size={12} />}
          </span>
        ) : (
          <>
            <span className="track-number-text">{number}</span>
            <span className="track-number-play">
              <PlayIcon size={12} />
            </span>
          </>
        )}
      </button>
      {imageUrl ? (
        <img src={imageUrl} alt="" className="track-art" />
      ) : (
        <span className="track-art" />
      )}
      <span className="track-title">
        <span className="track-name-line">
          <button className="track-name" onClick={onPlay}>
            {name}
          </button>
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="track-open"
            aria-label={`${openLabel}: ${name}`}
            title={openLabel}
          >
            ↗
          </a>
        </span>
        <span className="track-artists">
          {badge}
          {artists}
        </span>
      </span>
      <span className="track-album">{detail}</span>
      {extra}
      <span className="track-duration">
        {durationMs === undefined ? '' : formatTime(durationMs)}
      </span>
      <span className="track-action">{action}</span>
      {after}
    </li>
  )
}

/** Spotify songs as numbered rows, each with a button to add it to a b2b playlist. */
export function TrackList({ tracks }: { tracks: Track[] }) {
  const player = usePlayer()
  const songs = tracks.map((track) => songFromSpotify(track))
  return (
    <ol className="track-list">
      {tracks.map((track, index) => (
        <TrackRow
          openLabel="Open on Spotify"
          playing={player.current?.url === track.spotifyUrl}
          onPlay={() => player.play(songs, index)}
          key={`${track.id}-${index}`}
          number={index + 1}
          name={track.name}
          artists={track.artists}
          detail={track.album}
          url={track.spotifyUrl}
          imageUrl={track.imageUrl}
          durationMs={track.durationMs}
          action={<AddToPlaylist track={track} />}
        />
      ))}
    </ol>
  )
}

/** A horizontal row of song cards, for the home page. */
export function TrackShelf({ title, tracks }: { title: string; tracks: Track[] }) {
  if (tracks.length === 0) return null
  return (
    <section className="track-shelf" aria-label={title}>
      <h3>{title}</h3>
      <ul>
        {tracks.map((track, index) => (
          <li key={`${track.id}-${index}`} className="shelf-item">
            <a href={track.spotifyUrl} target="_blank" rel="noreferrer" className="shelf-card">
              {track.imageUrl ? (
                <img src={track.imageUrl} alt="" />
              ) : (
                <span className="shelf-card-art" />
              )}
              <span className="shelf-card-name">{track.name}</span>
              <span className="shelf-card-artists">{track.artists}</span>
            </a>
            <span className="shelf-card-add">
              <AddToPlaylist track={track} />
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
