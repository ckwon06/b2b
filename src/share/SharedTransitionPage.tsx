import type { SupabaseClient } from '@supabase/supabase-js'
import { type ReactNode, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { supabase } from '../auth/supabase'
import { fetchSound, saveSound } from '../board/takeSound'
import { useTakes } from '../board/useTakes'
import { BlurIn } from '../layout/BlurIn'
import { usePlayer } from '../player/usePlayer'
import { PlaylistCover } from '../playlists/PlaylistCover'
import { SOURCE_NAMES, songCount, withTransition } from '../playlists/playlists'
import { SourceBadge } from '../playlists/SourceBadge'
import { TransitionMark, TransitionViewer } from '../playlists/Transitions'
import { usePlaylists } from '../playlists/usePlaylists'
import { TrackRow } from '../spotify/TrackList'
import { isShareId, loadSharedTransition, ShareError, type SharedTransition } from './shares'
import '../playlists/PlaylistPage.css'

const sharedFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

type LoadState =
  | { kind: 'loading' }
  | { kind: 'notFound' }
  | { kind: 'problem'; message: string }
  | { kind: 'loaded'; share: SharedTransition }

function Empty({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="empty-state">
      <p className="empty-title">{title}</p>
      {children}
    </div>
  )
}

/**
 * Saves the shared playlist and its take into this browser's b2b, as if the user had made
 * them: a new take (with its sound downloaded, when it has one) and a playlist that uses it.
 */
function useSaveCopy(share: SharedTransition) {
  const { keep } = useTakes()
  const { importPlaylist } = usePlaylists()
  const navigate = useNavigate()
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  const saveCopy = async () => {
    setSaving(true)
    setProblem(null)
    try {
      const { id: _id, name, createdAt: _createdAt, sound, ...take } = share.take
      let ownSound: { id: string; offsetMs: number } | undefined
      if (sound?.url) {
        const id = crypto.randomUUID()
        // Without the sound, the copy still has the moves; better than no copy at all.
        ownSound = await fetchSound(sound.url)
          .then((blob) => saveSound(id, blob))
          .then(() => ({ id, offsetMs: sound.offsetMs }))
          .catch(() => undefined)
      }
      const kept = keep({ ...take, sound: ownSound }, name)
      const from = share.playlist.songs[share.fromIndex]
      const to = share.playlist.songs[share.fromIndex + 1]
      const playlist = importPlaylist(
        withTransition(
          { ...share.playlist, transitions: [] },
          { fromUrl: from.url, toUrl: to.url, takeId: kept.id },
        ),
      )
      navigate(`/playlists/${playlist.id}`)
    } catch (error) {
      setProblem((error as Error).message)
      setSaving(false)
    }
  }

  return { saveCopy, saving, problem }
}

function SharedPlaylist({ share }: { share: SharedTransition }) {
  const { playlist, take, fromIndex } = share
  const player = usePlayer()
  const [viewing, setViewing] = useState(true) // opens ready to play, as the link promised
  const { saveCopy, saving, problem } = useSaveCopy(share)
  const from = playlist.songs[fromIndex]
  const to = playlist.songs[fromIndex + 1]

  const saveButton = (
    <button
      type="button"
      className="button-secondary"
      onClick={() => void saveCopy()}
      disabled={saving}
    >
      {saving ? 'Saving…' : 'Save a copy'}
    </button>
  )
  const problemNotice = problem && (
    <p className="notice notice-error" role="alert">
      {problem}
    </p>
  )

  return (
    <article>
      <header className="playlist-header">
        <div className="playlist-header-cover">
          <PlaylistCover playlist={playlist} size="large" />
        </div>
        <div>
          <p className="playlist-kind">Shared transition</p>
          <BlurIn as="h1" text={playlist.name} plain />
          <p className="playlist-meta">
            {share.sharedBy ? `Shared by ${share.sharedBy}` : 'Shared'} on{' '}
            {sharedFormat.format(new Date(share.createdAt))} · {songCount(playlist)}
          </p>
          <div className="playlist-actions">
            <button
              className="play-all-button"
              onClick={() => player.play(playlist.songs, 0)}
              aria-label={`Play ${playlist.name}`}
              title="Play"
            >
              ▶
            </button>
            <button className="button-primary" onClick={() => setViewing(true)}>
              ⇄ {take.name}
            </button>
            {saveButton}
          </div>
          {problemNotice}
        </div>
      </header>

      <ol className="track-list playlist-songs">
        {playlist.songs.map((song, index) => (
          <TrackRow
            key={song.url}
            number={index + 1}
            name={song.name}
            artists={song.artists}
            detail={SOURCE_NAMES[song.source]}
            badge={<SourceBadge source={song.source} />}
            openLabel={`Open on ${SOURCE_NAMES[song.source]}`}
            playing={player.current?.url === song.url}
            onPlay={() => player.play(playlist.songs, index)}
            url={song.url}
            imageUrl={song.imageUrl}
            durationMs={song.durationMs}
            action={null}
            after={
              index === fromIndex && (
                <TransitionMark
                  take={take}
                  from={song}
                  to={playlist.songs[index + 1]}
                  onOpen={() => setViewing(true)}
                />
              )
            }
          />
        ))}
      </ol>

      {viewing && from && to && (
        <TransitionViewer
          take={take}
          from={from}
          to={to}
          onClose={() => setViewing(false)}
          actions={saveButton}
          below={problemNotice}
        />
      )}
    </article>
  )
}

/** The share with this id, as what the page should show. */
async function fetchShare(client: SupabaseClient, id: string): Promise<LoadState> {
  try {
    const share = await loadSharedTransition(client, id)
    return share ? { kind: 'loaded', share } : { kind: 'notFound' }
  } catch (error) {
    return {
      kind: 'problem',
      message: error instanceof ShareError ? error.message : "This transition couldn't be loaded.",
    }
  }
}

/** What a shared transition's link opens: the playlist as it was shared, with the take ready. */
export function SharedTransitionPage() {
  const { shareId } = useParams()
  const [state, setState] = useState<LoadState>({ kind: 'loading' })

  // Bumped by Try again, so the share is fetched once more.
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!supabase || !isShareId(shareId)) return
    let current = true // a slow answer for an earlier link or attempt is ignored
    void fetchShare(supabase, shareId).then((next) => current && setState(next))
    return () => {
      current = false
    }
  }, [shareId, attempt])

  const retry = () => {
    setState({ kind: 'loading' })
    setAttempt((count) => count + 1)
  }

  if (!supabase) {
    return (
      <Empty title="Sharing isn't set up here">
        <p>This copy of b2b isn't connected to its database.</p>
      </Empty>
    )
  }
  if (!isShareId(shareId) || state.kind === 'notFound') {
    return (
      <Empty title="Transition not found">
        <p>The link may be cut off, or the DJ who shared it deleted it.</p>
        <Link to="/home" className="button-primary">
          Go to b2b
        </Link>
      </Empty>
    )
  }
  if (state.kind === 'loading') {
    return (
      <p className="notice notice-waiting" role="status">
        Loading the shared transition…
      </p>
    )
  }
  if (state.kind === 'problem') {
    return (
      <Empty title="Couldn't load this transition">
        <p>{state.message}</p>
        <button className="button-primary" onClick={retry}>
          Try again
        </button>
      </Empty>
    )
  }
  return <SharedPlaylist share={state.share} />
}
