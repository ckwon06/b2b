import { type ChangeEvent, type FormEvent, type KeyboardEvent, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import type { KeptTake } from '../board/takes'
import { useTakes } from '../board/useTakes'
import { useShareButton } from '../share/useShareButton'
import { formatKey, type KeyNotation, loadNotation, saveNotation } from '../music/keys'
import type { MusicInfo } from '../music/musicInfo'
import { useMusicInfo } from '../music/useMusicInfo'
import { usePlayer } from '../player/usePlayer'
import { TrackRow } from '../spotify/TrackList'
import { useSpotify } from '../spotify/useSpotify'
import { shrinkToCover } from './coverImage'
import { PlaylistCover } from './PlaylistCover'
import {
  checkCoverFile,
  checkName,
  MAX_NAME_LENGTH,
  type Playlist,
  PlaylistStorageError,
  type Song,
  SOURCE_NAMES,
  songCount,
  songFromSpotify,
  transitionAfter,
} from './playlists'
import { fetchSoundCloudSong, fetchYouTubeSong, parseSongLink } from './songLinks'
import { SourceBadge } from './SourceBadge'
import { TransitionMark, TransitionPicker, TransitionViewer } from './Transitions'
import { CAN_DOWNLOAD, convertToMp3, mp3FileName } from './youtubeDownload'
import { useDragToReorder } from './useDragToReorder'
import { usePlaylists } from './usePlaylists'
import './PlaylistPage.css'
import { BlurIn } from '../layout/BlurIn'

const createdFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

type DownloadState = { song: string; problem?: string; done?: boolean } | null

const INFO_SOURCES = {
  GetSongBPM: 'From GetSongBPM',
  audio: "Measured from the song's audio",
  none: 'Not found on GetSongBPM',
}

/** The tempo and key cells of a song's row. */
function MusicCells({
  info,
  checking,
  notation,
}: {
  info: MusicInfo | undefined
  checking: boolean
  notation: KeyNotation
}) {
  const known = info && info.from !== 'none' ? info : null
  const missing = checking ? '…' : '—'
  const title = checking
    ? 'Finding tempo and key…'
    : info
      ? INFO_SOURCES[info.from]
      : 'Not looked up yet'
  return (
    <>
      <span className="track-music" title={title}>
        {known?.bpm ?? missing}
      </span>
      <span className="track-music track-key" title={title}>
        {known?.key ? formatKey(known.key, notation) : missing}
      </span>
    </>
  )
}

/** Switches how keys are written, and remembers the choice. */
function NotationSwitch({
  notation,
  onChange,
}: {
  notation: KeyNotation
  onChange: (notation: KeyNotation) => void
}) {
  return (
    <div className="notation-switch" role="group" aria-label="Write keys as">
      <span>Keys</span>
      {(['camelot', 'classic'] as const).map((choice) => (
        <button
          key={choice}
          aria-pressed={notation === choice}
          onClick={() => onChange(choice)}
          title={choice === 'camelot' ? 'Like 8A, as in rekordbox' : 'Like Am'}
        >
          {choice === 'camelot' ? 'Camelot' : 'Classic'}
        </button>
      ))}
    </div>
  )
}

/** Converts a YouTube song to an MP3 on this computer and saves it to Downloads. */
function DownloadButton({
  song,
  onChange,
}: {
  song: Song
  onChange: (state: DownloadState) => void
}) {
  const [working, setWorking] = useState(false)

  const download = async () => {
    setWorking(true)
    onChange({ song: song.name })
    try {
      const link = await convertToMp3(song)
      const anchor = document.createElement('a')
      anchor.href = link
      anchor.download = mp3FileName(song)
      anchor.click()
      onChange({ song: song.name, done: true })
    } catch (error) {
      onChange({ song: song.name, problem: (error as Error).message })
    } finally {
      setWorking(false)
    }
  }

  return (
    <button
      className="song-button download-button"
      onClick={download}
      disabled={working}
      aria-label={`Download ${song.name} as an MP3`}
      title="Download as an MP3 for rekordbox. Only download songs you have the rights to."
    >
      {working ? '…' : 'MP3'}
    </button>
  )
}

function DownloadNotice({ state }: { state: DownloadState }) {
  if (!state) return null
  if (state.problem) {
    return (
      <p className="notice notice-error" role="alert">
        {state.problem}
      </p>
    )
  }
  return (
    <p className={state.done ? 'notice notice-success' : 'notice notice-waiting'} role="status">
      {state.done
        ? `Saved “${state.song}” as an MP3. Look in your Downloads folder, then drag it into rekordbox.`
        : `Converting “${state.song}” to an MP3… this can take a minute for a long video.`}
    </p>
  )
}

function RenameForm({ playlist, onDone }: { playlist: Playlist; onDone: () => void }) {
  const { renamePlaylist } = usePlaylists()
  const [name, setName] = useState(playlist.name)
  const [problem, setProblem] = useState<string | null>(null)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const checked = checkName(name)
    if ('problem' in checked) {
      setProblem(checked.problem)
      return
    }
    try {
      renamePlaylist(playlist.id, checked.name)
      onDone()
    } catch (error) {
      if (!(error instanceof PlaylistStorageError)) throw error
      setProblem(error.message)
    }
  }

  return (
    <form className="new-playlist-form rename-form" onSubmit={submit} noValidate>
      <label htmlFor="playlist-name">Playlist name</label>
      <div className="new-playlist-row">
        <input
          id="playlist-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => event.key === 'Escape' && onDone()}
          maxLength={MAX_NAME_LENGTH + 20}
          aria-invalid={problem !== null}
          aria-describedby={problem ? 'playlist-name-problem' : undefined}
          onFocus={(event) => event.target.select()}
          autoFocus
        />
        <button className="button-primary">Save</button>
        <button type="button" className="button-secondary" onClick={onDone}>
          Cancel
        </button>
      </div>
      {problem && (
        <p id="playlist-name-problem" className="form-problem" role="alert">
          {problem}
        </p>
      )}
    </form>
  )
}

function AddSongForm({ playlist }: { playlist: Playlist }) {
  const { addSong } = usePlaylists()
  const { fetchTrack } = useSpotify()
  const [link, setLink] = useState('')
  const [adding, setAdding] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [added, setAdded] = useState<string | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setAdded(null)
    const parsed = parseSongLink(link)
    if ('problem' in parsed) {
      setProblem(parsed.problem)
      return
    }
    setAdding(true)
    try {
      const song =
        parsed.source === 'spotify'
          ? songFromSpotify(await fetchTrack(parsed.trackId))
          : parsed.source === 'youtube'
            ? await fetchYouTubeSong(parsed.videoId)
            : await fetchSoundCloudSong(parsed.url)
      if (addSong(playlist.id, song)) {
        setAdded(`Added “${song.name}”`)
        setLink('')
        setProblem(null)
      } else {
        setProblem(`“${song.name}” is already in this playlist.`)
      }
    } catch (error) {
      setProblem((error as Error).message)
    } finally {
      setAdding(false)
    }
  }

  return (
    <form className="new-playlist-form add-song-form" onSubmit={submit} noValidate>
      <label htmlFor="song-link">Add a song from a Spotify, SoundCloud or YouTube link</label>
      <div className="new-playlist-row">
        <input
          id="song-link"
          value={link}
          onChange={(event) => setLink(event.target.value)}
          placeholder="Paste a Spotify, SoundCloud or YouTube link"
          aria-invalid={problem !== null}
          aria-describedby={problem ? 'song-link-problem' : undefined}
          disabled={adding}
        />
        <button className="button-primary" disabled={adding}>
          {adding ? 'Adding…' : 'Add'}
        </button>
      </div>
      {problem && (
        <p id="song-link-problem" className="form-problem" role="alert">
          {problem}
        </p>
      )}
      {added && (
        <p className="notice notice-success" role="status">
          {added}
        </p>
      )}
    </form>
  )
}

/** A button that opens the device's file picker and makes the chosen picture the cover. */
function EditCoverButton({
  playlist,
  onProblem,
}: {
  playlist: Playlist
  onProblem: (problem: string | null) => void
}) {
  const { setCover } = usePlaylists()
  const fileInput = useRef<HTMLInputElement>(null)
  const [working, setWorking] = useState(false)

  const useChosenFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = '' // so choosing the same file again still counts as a change
    if (!file) return
    const problem = checkCoverFile(file)
    onProblem(problem)
    if (problem) return
    setWorking(true)
    try {
      setCover(playlist.id, await shrinkToCover(file))
    } catch (error) {
      onProblem(
        error instanceof PlaylistStorageError
          ? "This browser's storage is full, so the cover wasn't saved."
          : (error as Error).message,
      )
    } finally {
      setWorking(false)
    }
  }

  return (
    <>
      <button
        type="button"
        className="button-secondary"
        onClick={() => fileInput.current?.click()}
        disabled={working}
      >
        {working ? 'Saving cover…' : 'Edit cover'}
      </button>
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        hidden
        onChange={useChosenFile}
        aria-label={`Choose a cover picture for ${playlist.name}`}
      />
    </>
  )
}

/** Which gap between songs is open: the take placed there, or the list to pick one from. */
type OpenGap = { index: number; picking: boolean } | null

/** A placed transition's window on the DJ's own playlist: Share, Change take and Remove. */
function PlacedTransition({
  playlist,
  take,
  from,
  to,
  onChange,
  onRemove,
  onClose,
}: {
  playlist: Playlist
  take: KeptTake
  from: Song
  to: Song
  onChange: () => void
  onRemove: () => void
  onClose: () => void
}) {
  const { shareButton, sharePopup } = useShareButton({ playlist, take, from, to })
  return (
    <TransitionViewer
      take={take}
      from={from}
      to={to}
      onClose={onClose}
      below={sharePopup}
      actions={
        <>
          {shareButton}
          <button type="button" className="button-secondary" onClick={onChange}>
            Change take
          </button>
          <button type="button" className="button-secondary button-danger" onClick={onRemove}>
            Remove from playlist
          </button>
        </>
      }
    />
  )
}

/** The window for the gap after song `index`: its take to view and hear, or a take to pick. */
function GapWindow({
  playlist,
  gap,
  onGap,
}: {
  playlist: Playlist
  gap: { index: number; picking: boolean }
  onGap: (gap: OpenGap) => void
}) {
  const { placeTransition, removeTransition } = usePlaylists()
  const { takes } = useTakes()
  const [problem, setProblem] = useState<string | null>(null)
  const from = playlist.songs[gap.index]
  const to = playlist.songs[gap.index + 1]
  if (!from || !to) return null
  const placed = transitionAfter(playlist, gap.index)
  const take = takes.find((candidate) => candidate.id === placed?.takeId)
  const close = () => onGap(null)

  if (take && !gap.picking) {
    return (
      <PlacedTransition
        playlist={playlist}
        take={take}
        from={from}
        to={to}
        onChange={() => onGap({ index: gap.index, picking: true })}
        onRemove={() => {
          removeTransition(playlist.id, from.url, to.url)
          close()
        }}
        onClose={close}
      />
    )
  }
  return (
    <TransitionPicker
      takes={takes}
      from={from}
      to={to}
      problem={problem}
      onClose={close}
      onPick={(picked) => {
        try {
          placeTransition(playlist.id, { fromUrl: from.url, toUrl: to.url, takeId: picked.id })
          onGap({ index: gap.index, picking: false }) // straight to the placed take
        } catch (error) {
          setProblem((error as Error).message)
        }
      }}
    />
  )
}

export function PlaylistPage() {
  const { playlistId } = useParams()
  const { playlists, removeSong, moveSong, deletePlaylist } = usePlaylists()
  const player = usePlayer()
  const navigate = useNavigate()
  const [renaming, setRenaming] = useState(false)
  const [coverProblem, setCoverProblem] = useState<string | null>(null)
  const [download, setDownload] = useState<DownloadState>(null)
  const [notation, setNotation] = useState<KeyNotation>(() => loadNotation(localStorage))
  const [openGap, setOpenGap] = useState<OpenGap>(null)
  const { takes } = useTakes()
  const playlist = playlists.find((candidate) => candidate.id === playlistId)
  const music = useMusicInfo(playlist)
  const reorder = useDragToReorder((from, to) => {
    const song = playlist?.songs[from]
    if (playlist && song) moveSong(playlist.id, song.url, to)
  })

  if (!playlist) {
    return (
      <div className="empty-state">
        <p className="empty-title">Playlist not found</p>
        <p>It may have been made in a different browser.</p>
        <Link to="/home" className="button-primary">
          Back to home
        </Link>
      </div>
    )
  }

  const confirmDelete = () => {
    if (
      !window.confirm(
        `Delete “${playlist.name}” and its ${songCount(playlist)}? This can't be undone.`,
      )
    ) {
      return
    }
    deletePlaylist(playlist.id)
    navigate('/home')
  }

  // Alt + ↑ or ↓ moves the song whose row has the keyboard's focus.
  const moveWithKeys = (event: KeyboardEvent<HTMLOListElement>) => {
    if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return
    const rows = [...event.currentTarget.children]
    const from = rows.findIndex((row) => row.contains(event.target as Node))
    const song = playlist.songs[from]
    if (!song) return
    event.preventDefault()
    moveSong(playlist.id, song.url, from + (event.key === 'ArrowUp' ? -1 : 1))
  }

  return (
    <article>
      <header className="playlist-header">
        <div className="playlist-header-cover">
          <PlaylistCover playlist={playlist} size="large" />
        </div>
        <div>
          <p className="playlist-kind">Playlist</p>
          {renaming ? (
            <RenameForm playlist={playlist} onDone={() => setRenaming(false)} />
          ) : (
            <BlurIn as="h1" text={playlist.name} plain />
          )}
          <p className="playlist-meta">
            Created {createdFormat.format(new Date(playlist.createdAt))} · {songCount(playlist)}
          </p>
          {!renaming && (
            <div className="playlist-actions">
              <button
                className="play-all-button"
                onClick={() => player.play(playlist.songs, 0)}
                disabled={playlist.songs.length === 0}
                aria-label={`Play ${playlist.name}`}
                title="Play"
              >
                ▶
              </button>
              <button className="button-secondary" onClick={() => setRenaming(true)}>
                Rename
              </button>
              <EditCoverButton playlist={playlist} onProblem={setCoverProblem} />
              <button className="button-secondary button-danger" onClick={confirmDelete}>
                Delete playlist
              </button>
            </div>
          )}
          {coverProblem && (
            <p className="notice notice-error" role="alert">
              {coverProblem}
            </p>
          )}
        </div>
      </header>

      <AddSongForm playlist={playlist} />

      {playlist.songs.length === 0 ? (
        <div className="empty-state">
          <p className="empty-title">No songs yet</p>
          <p>Paste a song link above, or press + on any Spotify song in b2b.</p>
        </div>
      ) : (
        <>
          <DownloadNotice state={download} />
          {music.problem && (
            <p className="notice notice-error" role="alert">
              {music.problem}
              <button className="button-secondary" onClick={music.retry}>
                Try again
              </button>
            </p>
          )}
          <div className="track-list-top">
            <NotationSwitch
              notation={notation}
              onChange={(choice) => {
                setNotation(choice)
                saveNotation(localStorage, choice)
              }}
            />
          </div>
          <div className="track-header" aria-hidden="true">
            <span>#</span>
            <span />
            <span>Title</span>
            <span className="track-album">Added</span>
            <span className="track-music">BPM</span>
            <span className="track-music">Key</span>
            <span className="track-duration">Time</span>
            <span />
          </div>
          <ol
            className="track-list playlist-songs"
            onPointerDown={reorder.onPointerDown}
            onKeyDown={moveWithKeys}
            aria-describedby="reorder-hint"
          >
            {playlist.songs.map((song, index) => (
              <TrackRow
                key={song.url}
                number={index + 1}
                name={song.name}
                artists={song.artists}
                detail={`Added ${createdFormat.format(new Date(song.addedAt))}`}
                badge={<SourceBadge source={song.source} />}
                extra={
                  <MusicCells
                    info={song.musicInfo}
                    checking={music.checking === song.url}
                    notation={notation}
                  />
                }
                openLabel={`Open on ${SOURCE_NAMES[song.source]}`}
                playing={player.current?.url === song.url}
                onPlay={() => player.play(playlist.songs, index)}
                url={song.url}
                imageUrl={song.imageUrl}
                durationMs={song.durationMs}
                after={
                  index < playlist.songs.length - 1 && (
                    <TransitionMark
                      take={takes.find(
                        (take) => take.id === transitionAfter(playlist, index)?.takeId,
                      )}
                      from={song}
                      to={playlist.songs[index + 1]}
                      onOpen={() => setOpenGap({ index, picking: false })}
                    />
                  )
                }
                action={
                  <span className="song-buttons">
                    {CAN_DOWNLOAD && song.source === 'youtube' && (
                      <DownloadButton song={song} onChange={setDownload} />
                    )}
                    <button
                      className="song-button remove-button"
                      onClick={() => removeSong(playlist.id, song.url)}
                      aria-label={`Remove ${song.name} from ${playlist.name}`}
                      title="Remove from playlist"
                    >
                      ×
                    </button>
                  </span>
                }
              />
            ))}
          </ol>
          <p id="reorder-hint" className="reorder-hint">
            Hold a song and drag it to move it. With a keyboard: Alt + ↑ or ↓. Point between two
            songs to add a transition you recorded on The Board.
          </p>
          {openGap && <GapWindow playlist={playlist} gap={openGap} onGap={setOpenGap} />}
        </>
      )}
    </article>
  )
}
