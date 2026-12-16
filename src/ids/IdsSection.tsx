import { useEffect, useRef, useState } from 'react'
import { PauseIcon, PlayIcon } from '../layout/Icons'
import { AddSongToPlaylist } from '../playlists/AddToPlaylist'
import { songFromSpotify } from '../playlists/playlists'
import { useSpotify } from '../spotify/useSpotify'
import { pagesOf, type Tune } from './ids'
import { useIds } from './useIds'
import './Ids.css'
import { BlurIn } from '../layout/BlurIn'

const PER_COLUMN = 5
const releaseDay = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})

function spotifySearch(tune: Tune): string {
  return `https://open.spotify.com/search/${encodeURIComponent(`${tune.artist} ${tune.title}`)}`
}

/** The + on a tune: finds the same song on Spotify, since b2b playlists play Spotify songs. */
function AddTune({ tune }: { tune: Tune }) {
  const spotify = useSpotify()
  const getSong = async () => {
    const track = await spotify.findTrack({
      isrc: tune.isrc,
      title: tune.title,
      artist: tune.artist,
    })
    if (!track) throw new Error('Spotify doesn’t have this one yet.')
    return songFromSpotify(track)
  }
  const blocked =
    spotify.status === 'connected' ? undefined : (
      <>
        b2b adds tunes from Spotify.{' '}
        {spotify.status === 'notConfigured' ? (
          'Spotify isn’t set up on this copy of b2b.'
        ) : spotify.status === 'loading' ? (
          'Connecting to Spotify…'
        ) : (
          <button type="button" className="text-button" onClick={spotify.connect}>
            Connect Spotify
          </button>
        )}
      </>
    )
  return <AddSongToPlaylist name={tune.title} getSong={getSong} blocked={blocked} />
}

function TuneRow({
  tune,
  playing,
  onTogglePreview,
}: {
  tune: Tune
  playing: boolean
  onTogglePreview: () => void
}) {
  return (
    <li className="tune">
      <span className="tune-cover">
        <img src={tune.coverUrl} alt="" loading="lazy" />
        {tune.previewUrl && (
          <button
            type="button"
            className="tune-play"
            onClick={onTogglePreview}
            aria-label={`${playing ? 'Stop' : 'Play'} a preview of ${tune.title}`}
            aria-pressed={playing}
          >
            {playing ? <PauseIcon /> : <PlayIcon />}
          </button>
        )}
      </span>
      <span className="tune-text">
        <span className="tune-title">{tune.title}</span>
        <span className="tune-artist">{tune.artist}</span>
        <span className="tune-why">
          {tune.because} · {releaseDay.format(Date.parse(tune.releaseDate))}
        </span>
      </span>
      <AddTune tune={tune} />
      <a
        className="tune-spotify"
        href={spotifySearch(tune)}
        target="_blank"
        rel="noopener noreferrer"
        title="Find it on Spotify"
      >
        Spotify ↗
      </a>
    </li>
  )
}

/** "What's the ID?": new tunes picked from what the user plays, five to a column, swiped sideways. */
export function IdsSection() {
  const { state, seeds, isStarter, refresh: refreshTunes } = useIds()
  const row = useRef<HTMLUListElement>(null)
  const preview = useRef<HTMLAudioElement | null>(null)
  const [playingId, setPlayingId] = useState<string | null>(null)
  const [page, setPage] = useState(0)

  const tunes = state.status === 'ready' ? state.tunes : []
  const pages = pagesOf(tunes, PER_COLUMN)

  useEffect(() => () => preview.current?.pause(), [])

  const refresh = () => {
    row.current?.scrollTo({ left: 0 })
    setPage(0)
    refreshTunes()
  }

  const togglePreview = (tune: Tune) => {
    preview.current?.pause()
    if (playingId === tune.id || !tune.previewUrl) {
      setPlayingId(null)
      return
    }
    const audio = new Audio(tune.previewUrl)
    audio.onended = () => setPlayingId(null)
    audio.play().catch(() => setPlayingId(null))
    preview.current = audio
    setPlayingId(tune.id)
  }

  const showPage = (index: number) => {
    const column = row.current?.children[index] as HTMLElement | undefined
    if (column) row.current?.scrollTo({ left: column.offsetLeft, behavior: 'smooth' })
  }
  const trackPage = () => {
    const list = row.current
    if (list) setPage(Math.round(list.scrollLeft / list.clientWidth))
  }

  return (
    <section className="discover-section ids-section" aria-labelledby="ids-heading">
      <div className="section-head">
        <BlurIn id="ids-heading" text="~“What’s ~the ID?”" />
        <span className="section-note">
          {state.status === 'loading' ? 'Digging…' : 'New tunes picked for you'}
        </span>
        <div className="section-actions">
          <button
            type="button"
            className="icon-button"
            onClick={refresh}
            disabled={state.status === 'loading'}
            aria-label="Refresh new tunes"
            title="Refresh new tunes"
          >
            ↻
          </button>
          <button
            type="button"
            className="icon-button"
            onClick={() => showPage(page - 1)}
            disabled={page === 0}
            aria-label="Previous five tunes"
            title="Previous five"
          >
            ‹
          </button>
          <button
            type="button"
            className="icon-button"
            onClick={() => showPage(page + 1)}
            disabled={page >= pages.length - 1}
            aria-label="Next five tunes"
            title="Next five"
          >
            ›
          </button>
        </div>
      </div>

      {state.status === 'loading' && (
        <ol className="tune-column tune-column-loading" aria-hidden="true">
          {Array.from({ length: PER_COLUMN }, (_, index) => (
            <li key={index} className="tune" />
          ))}
        </ol>
      )}

      {state.status === 'failed' && (
        <p className="section-message" role="alert">
          {state.problem}{' '}
          <button type="button" className="text-button" onClick={refresh}>
            Try again
          </button>
        </p>
      )}

      {state.status === 'ready' && tunes.length === 0 && (
        <p className="section-message">
          No new releases from artists like yours in the last four months. Add more songs to your
          playlists to widen the search.
        </p>
      )}

      {pages.length > 0 && (
        <>
          <ul className="ids-row" ref={row} onScroll={trackPage}>
            {pages.map((column, index) => (
              <li key={index}>
                <ol
                  className="tune-column"
                  aria-label={`Tunes ${index * PER_COLUMN + 1} to ${index * PER_COLUMN + column.length}`}
                >
                  {column.map((tune) => (
                    <TuneRow
                      key={tune.id}
                      tune={tune}
                      playing={playingId === tune.id}
                      onTogglePreview={() => togglePreview(tune)}
                    />
                  ))}
                </ol>
              </li>
            ))}
          </ul>
          {pages.length > 1 && (
            <p className="ids-pages section-note">
              {page + 1} of {pages.length}
              {page === 0 && ' · swipe for five more →'}
            </p>
          )}
        </>
      )}

      <p className="section-note">
        {isStarter
          ? 'Starting from Prospa, Kettama and John Summit. Add songs to your b2b playlists or connect Spotify to make these yours.'
          : `From what you play: ${seeds
              .slice(0, 4)
              .map((seed) => seed.name)
              .join(', ')}${seeds.length > 4 ? ' and more' : ''}.`}{' '}
        Found through Deezer.
      </p>
    </section>
  )
}
