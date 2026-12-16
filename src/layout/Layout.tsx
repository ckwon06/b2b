import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { useAccount } from '../auth/useAccount'
import '../auth/Account.css'
import { PlayerBar } from '../player/PlayerBar'
import { PlusIcon } from './Icons'
import { untitledName } from '../playlists/playlists'
import { usePlaylists } from '../playlists/usePlaylists'
import '../spotify/Spotify.css'
import './Layout.css'
import { useScrollToTop } from './useScrollToTop'

/** Whether the page has scrolled away from the top, so the top bar can frost over. */
function useScrolled(): boolean {
  const [scrolled, setScrolled] = useState(() => window.scrollY > 8)
  useEffect(() => {
    const check = () => setScrolled(window.scrollY > 8)
    window.addEventListener('scroll', check, { passive: true })
    return () => window.removeEventListener('scroll', check)
  }, [])
  return scrolled
}

/**
 * The frame around every page, laid out like the landing page: a slim top bar (logo, links,
 * new playlist and account), the page open and centred under it, and the player floating at
 * the bottom. Your playlists live on Home.
 */
export function Layout() {
  const { playlists, createPlaylist } = usePlaylists()
  const navigate = useNavigate()
  const [createProblem, setCreateProblem] = useState<string | null>(null)
  const { status: accountStatus, account } = useAccount()
  const scrolled = useScrolled()
  useScrollToTop()

  // Like a streaming app: + makes a playlist straight away and opens it, where it can be renamed.
  const createPlaylistNow = () => {
    try {
      const playlist = createPlaylist(untitledName(playlists))
      setCreateProblem(null)
      navigate(`/playlists/${playlist.id}`)
    } catch (error) {
      setCreateProblem((error as Error).message)
    }
  }

  return (
    <div className="layout">
      <header className={`topbar${scrolled ? ' is-scrolled' : ''}`}>
        <Link to="/home" className="logo">
          b2b
          <i aria-hidden="true" />
        </Link>
        <nav className="topbar-links" aria-label="Main">
          <NavLink to="/home">Home</NavLink>
          <NavLink to="/discover">Discover</NavLink>
          <NavLink to="/board">Board</NavLink>
          <NavLink to="/themes">Themes</NavLink>
        </nav>
        <div className="topbar-end">
          <button
            type="button"
            className="plus-button"
            onClick={createPlaylistNow}
            aria-label="Create a playlist"
            title="Create a playlist"
          >
            <PlusIcon />
          </button>
          {/* Hidden until b2b's user database is connected, so nobody lands on a dead end. */}
          {accountStatus !== 'notConfigured' &&
            (account ? (
              <NavLink to="/login" className="pill pill-quiet topbar-account">
                {account.djName ?? account.firstName ?? 'Your account'}
              </NavLink>
            ) : (
              <NavLink to="/login" className="pill">
                Sign in{' '}
                <b className="pill-arrow" aria-hidden="true">
                  →
                </b>
              </NavLink>
            ))}
        </div>
      </header>
      {createProblem && (
        <p className="notice notice-error topbar-problem" role="alert">
          {createProblem}
        </p>
      )}
      <main className="page">
        <Outlet />
      </main>
      <PlayerBar />
    </div>
  )
}
