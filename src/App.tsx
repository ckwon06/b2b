import { BrowserRouter, Link, Route, Routes } from 'react-router'
import { AccountProvider } from './auth/AccountProvider'
import { LoginPage } from './auth/LoginPage'
import { BoardPage } from './board/BoardPage'
import { HomePage } from './home/HomePage'
import { Layout } from './layout/Layout'
import { LandingPage } from './landing/LandingPage'
import { DiscoverPage } from './news/DiscoverPage'
import { PlaylistPage } from './playlists/PlaylistPage'
import { PlayerProvider } from './player/PlayerProvider'
import { PlaylistsProvider } from './playlists/PlaylistsContext'
import { SharedTransitionPage } from './share/SharedTransitionPage'
import { SpotifyCallbackPage } from './spotify/SpotifyCallbackPage'
import { SpotifyProvider } from './spotify/SpotifyProvider'
import { SpotifyTracksPage } from './spotify/SpotifyTracksPage'
import { ThemesPage } from './theme/ThemesPage'

function NotFoundPage() {
  return (
    <div className="empty-state">
      <p className="empty-title">Page not found</p>
      <Link to="/home" className="button-primary">
        Back to home
      </Link>
    </div>
  )
}

function App() {
  return (
    <AccountProvider>
      <PlaylistsProvider>
        <SpotifyProvider>
          <PlayerProvider>
            <BrowserRouter>
              <Routes>
                {/* The landing page is the first thing at b2b's link, with no sidebar or player. */}
                <Route index element={<LandingPage />} />
                <Route element={<Layout />}>
                  <Route path="home" element={<HomePage />} />
                  <Route path="playlists/:playlistId" element={<PlaylistPage />} />
                  <Route path="spotify/liked" element={<SpotifyTracksPage />} />
                  <Route path="spotify/playlists/:playlistId" element={<SpotifyTracksPage />} />
                  <Route path="callback" element={<SpotifyCallbackPage />} />
                  <Route path="shared/:shareId" element={<SharedTransitionPage />} />
                  <Route path="discover" element={<DiscoverPage />} />
                  <Route path="board" element={<BoardPage />} />
                  <Route path="themes" element={<ThemesPage />} />
                  <Route path="login" element={<LoginPage />} />
                  <Route path="*" element={<NotFoundPage />} />
                </Route>
              </Routes>
            </BrowserRouter>
          </PlayerProvider>
        </SpotifyProvider>
      </PlaylistsProvider>
    </AccountProvider>
  )
}

export default App
