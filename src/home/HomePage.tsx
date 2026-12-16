import { type CSSProperties, type FormEvent, useState } from 'react'
import { Link } from 'react-router'
import { useAccount } from '../auth/useAccount'
import { checkName, MAX_NAME_LENGTH, PlaylistStorageError, songCount } from '../playlists/playlists'
import { PlaylistCover } from '../playlists/PlaylistCover'
import { usePlaylists } from '../playlists/usePlaylists'
import { SpotifySection } from '../spotify/SpotifySection'
import { BlurIn } from '../layout/BlurIn'
import { PlusIcon } from '../layout/Icons'
import { useInView } from '../layout/useInView'
import { greeting } from './greeting'
import { ScrollReveal } from './ScrollReveal'
import './Home.css'

const STATEMENT =
  'Build sets with your friends, share the songs you find, and show exactly how you mixed them.'

function NewPlaylistForm({
  onCreated,
  onCancel,
}: {
  onCreated: (name: string) => void
  onCancel: () => void
}) {
  const { createPlaylist } = usePlaylists()
  const [name, setName] = useState('')
  const [problem, setProblem] = useState<string | null>(null)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const checked = checkName(name)
    if ('problem' in checked) {
      setProblem(checked.problem)
      return
    }
    try {
      createPlaylist(checked.name)
      onCreated(checked.name)
    } catch (error) {
      if (!(error instanceof PlaylistStorageError)) throw error
      setProblem(error.message)
    }
  }

  return (
    <form
      className="new-playlist-form"
      onSubmit={submit}
      onKeyDown={(event) => event.key === 'Escape' && onCancel()}
    >
      <label htmlFor="new-playlist-name">Name your playlist</label>
      <div className="new-playlist-row">
        <input
          id="new-playlist-name"
          value={name}
          onChange={(event) => {
            setName(event.target.value)
            setProblem(null)
          }}
          placeholder="Saturday set, House vault…"
          maxLength={MAX_NAME_LENGTH + 1}
          autoFocus
          aria-invalid={problem !== null}
          aria-describedby={problem ? 'new-playlist-problem' : undefined}
        />
        <button type="submit" className="button-primary">
          Create
        </button>
        <button type="button" className="button-secondary" onClick={onCancel}>
          Cancel
        </button>
      </div>
      {problem && (
        <p id="new-playlist-problem" className="form-problem" role="alert">
          {problem}
        </p>
      )}
    </form>
  )
}

export function HomePage() {
  const { playlists, loadError, syncProblem } = usePlaylists()
  const { account } = useAccount()
  const name = account?.firstName ?? account?.djName
  const [creating, setCreating] = useState(false)
  const [justCreated, setJustCreated] = useState<string | null>(null)
  const { ref: gridRef, inView: gridInView } = useInView<HTMLUListElement>()

  return (
    <div className="home">
      <header className="home-hero">
        <div className="hero-copy">
          {name && <p className="home-greeting">{greeting(name)}</p>}
          <BlurIn as="h1" className="slogan" text="~wanna b2b?" />
          <p className="home-subtitle">Your sets and vaults, all in one place.</p>
        </div>
        <a href="#b2b-statement" className="scroll-cue">
          scroll down ↓
        </a>
      </header>

      <ScrollReveal id="b2b-statement" text={STATEMENT} />

      {loadError && (
        <p className="notice notice-error" role="alert">
          {loadError} Your playlists can't be shown right now.
        </p>
      )}
      {syncProblem && (
        <p className="notice notice-waiting" role="status">
          {syncProblem}
        </p>
      )}

      <section aria-labelledby="your-playlists">
        <div className="section-heading">
          <div>
            <p className="eyebrow">// Sets and vaults</p>
            <BlurIn id="your-playlists" text="~Your playlists" />
          </div>
          {!creating && (
            <button
              className="pill"
              onClick={() => {
                setCreating(true)
                setJustCreated(null)
              }}
            >
              <PlusIcon /> New playlist
            </button>
          )}
        </div>

        {creating && (
          <NewPlaylistForm
            onCreated={(name) => {
              setCreating(false)
              setJustCreated(name)
            }}
            onCancel={() => setCreating(false)}
          />
        )}
        {justCreated && (
          <p className="notice notice-success" role="status">
            Created “{justCreated}”.
          </p>
        )}

        {playlists.length === 0 && !creating ? (
          <div className="empty-state">
            <p className="empty-title">No playlists yet</p>
            <p>Make one for your next set, or a vault for songs you find.</p>
            <button className="pill" onClick={() => setCreating(true)}>
              Create your first playlist{' '}
              <b className="pill-arrow" aria-hidden="true">
                →
              </b>
            </button>
          </div>
        ) : (
          <ul ref={gridRef} className={`playlist-grid rise-in${gridInView ? ' is-in' : ''}`}>
            {playlists.map((playlist, index) => (
              <li key={playlist.id} style={{ '--d': index } as CSSProperties}>
                <Link to={`/playlists/${playlist.id}`} className="playlist-card">
                  <PlaylistCover playlist={playlist} size="large" />
                  <span className="playlist-card-name">{playlist.name}</span>
                  <span className="playlist-card-meta">Playlist · {songCount(playlist)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <SpotifySection />
    </div>
  )
}
