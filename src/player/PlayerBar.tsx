import type { CSSProperties } from 'react'
import { SOURCE_NAMES } from '../playlists/playlists'
import { SourceBadge } from '../playlists/SourceBadge'
import { PauseIcon, PlayIcon } from '../layout/Icons'
import { embedFor } from './embeds'
import { NOTHING_PLAYED, type Playback, type PlaybackControls, type PlayerEvents } from './playback'
import { SoundCloudPlayer } from './SoundCloudPlayer'
import { SpotifyPlayer } from './SpotifyPlayer'
import { formatTime } from './time'
import { usePlayer } from './usePlayer'
import { YouTubePlayer } from './YouTubePlayer'
import './PlayerBar.css'

/** The song's timeline, the same for every service. */
function Timeline({
  playback,
  controls,
}: {
  playback: Playback
  controls: PlaybackControls | null
}) {
  return (
    <div className="player-timeline">
      <span className="player-time">{formatTime(playback.positionMs)}</span>
      <input
        type="range"
        min={0}
        max={playback.durationMs || 1}
        step={1000}
        value={playback.positionMs}
        onChange={(event) => controls?.seek(Number(event.target.value))}
        aria-label="Position in the song"
        aria-valuetext={`${formatTime(playback.positionMs)} of ${formatTime(playback.durationMs)}`}
        disabled={!controls || playback.durationMs === 0}
        style={
          {
            '--progress': `${(playback.positionMs / (playback.durationMs || 1)) * 100}%`,
          } as CSSProperties
        }
      />
      <span className="player-time">{formatTime(playback.durationMs)}</span>
    </div>
  )
}

/** The bar along the bottom that plays the chosen song, like a streaming app's. */
export function PlayerBar() {
  const player = usePlayer()
  const { current, hasPrevious, hasNext, previous, next, stop, playback, controls } = player
  if (!current) return null
  const embed = embedFor(current)
  const shown = playback ?? NOTHING_PLAYED
  const playing = player.isPlaying
  const events: PlayerEvents = {
    onPlayback: player.reportPlayback,
    onControls: player.reportControls,
    onFinish: next,
  }

  return (
    <section className="player-bar" aria-label="Now playing">
      <div className="player-song">
        {embed?.kind === 'youtube' ? (
          <YouTubePlayer key="youtube" videoId={embed.videoId} {...events} />
        ) : current.imageUrl ? (
          <img src={current.imageUrl} alt="" className="player-art" />
        ) : (
          <span className="player-art" />
        )}
        <span className="player-title">
          <span className="player-name">{current.name}</span>
          <span className="player-artists">
            <SourceBadge source={current.source} />
            {current.artists}
          </span>
        </span>
      </div>

      <div className="player-center">
        <div className="player-controls">
          <button
            className="player-button"
            onClick={previous}
            disabled={!hasPrevious}
            aria-label="Previous song"
            title="Previous"
          >
            ⏮
          </button>
          <button
            className="player-toggle"
            onClick={() => controls?.toggle()}
            disabled={!controls}
            aria-label={playing ? 'Pause' : 'Play'}
            title={controls ? (playing ? 'Pause' : 'Play') : 'Loading…'}
          >
            {playing ? <PauseIcon size={16} /> : <PlayIcon size={16} />}
          </button>
          <button
            className="player-button"
            onClick={next}
            disabled={!hasNext}
            aria-label="Next song"
            title="Next"
          >
            ⏭
          </button>
        </div>

        {embed === null ? (
          <p className="player-problem">This song's link can't be played.</p>
        ) : (
          <Timeline playback={shown} controls={controls} />
        )}
        {embed?.kind === 'soundcloud' && (
          <SoundCloudPlayer
            key="soundcloud"
            src={embed.src}
            title={`${current.name} on SoundCloud`}
            {...events}
          />
        )}
        {embed?.kind === 'spotify' && <SpotifyPlayer key="spotify" uri={embed.uri} {...events} />}
      </div>

      <div className="player-end">
        <a href={current.url} target="_blank" rel="noreferrer" className="player-open">
          Open on {SOURCE_NAMES[current.source]} ↗
        </a>
        <button className="player-button" onClick={stop} aria-label="Close player" title="Close">
          ×
        </button>
      </div>
    </section>
  )
}
