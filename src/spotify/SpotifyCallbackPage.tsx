import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { finishSignIn, SPOTIFY_CLIENT_ID } from './auth'

// Sign-in codes work once, so the exchange must not run twice (React runs
// effects twice in development).
let finishing: Promise<unknown> | null = null

/** Where Spotify sends the browser back after sign-in. */
export function SpotifyCallbackPage() {
  const [problem, setProblem] = useState<string | null>(
    SPOTIFY_CLIENT_ID ? null : 'b2b is not set up with a Spotify app yet.',
  )

  useEffect(() => {
    if (!SPOTIFY_CLIENT_ID) return
    finishing ??= finishSignIn(SPOTIFY_CLIENT_ID, new URL(location.href))
    finishing
      // A full reload starts b2b again, now signed in.
      .then(() => location.replace('/home'))
      .catch((error: Error) => setProblem(error.message))
  }, [])

  if (problem) {
    return (
      <div className="empty-state">
        <p className="empty-title">Spotify isn't connected</p>
        <p>{problem}</p>
        <Link to="/home" className="button-primary">
          Back to home
        </Link>
      </div>
    )
  }
  return <p className="notice notice-waiting">Finishing the Spotify sign-in…</p>
}
