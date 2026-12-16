import { type ReactNode, useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { Board } from '../board/Board'
import type { KeptTake } from '../board/takes'
import { useReplay } from '../board/useReplay'
import { usePlayer } from '../player/usePlayer'
import { formatTime } from '../player/time'
import type { Song } from './playlists'
import './Transitions.css'

const createdFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

/** The songs rekordbox showed on each deck while the take recorded, if its window was shared. */
function takeSongs(take: KeptTake): string | null {
  const one = take.screen?.decks[1].title
  const two = take.screen?.decks[2].title
  return one || two ? `${one || '?'} → ${two || '?'}` : null
}

function takeDetails(take: KeptTake): string {
  return [
    createdFormat.format(new Date(take.createdAt)),
    formatTime(take.durationMs),
    take.sound ? 'with sound' : 'no sound',
  ].join(' · ')
}

/**
 * The mark in the gap between two songs: the placed take's name, which opens it, or a
 * faint + that places one, as tapping between songs does in Spotify's Mix.
 */
export function TransitionMark({
  take,
  from,
  to,
  onOpen,
}: {
  take: KeptTake | undefined
  from: Song
  to: Song
  onOpen: () => void
}) {
  return (
    <div className={take ? 'transition-mark transition-mark-placed' : 'transition-mark'}>
      <button
        type="button"
        className="transition-mark-button"
        onClick={onOpen}
        aria-label={
          take
            ? `Transition “${take.name}” from ${from.name} into ${to.name}. View and listen.`
            : `Add a transition from ${from.name} into ${to.name}`
        }
        title={take ? 'View and listen to this transition' : 'Add a transition you recorded'}
      >
        {take ? (
          <>
            <span className="transition-mark-icon" aria-hidden="true">
              ⇄
            </span>
            {take.name}
            {take.sound && (
              <span className="transition-mark-sound" aria-hidden="true">
                ♪
              </span>
            )}
          </>
        ) : (
          '+ transition'
        )}
      </button>
    </div>
  )
}

/** A modal window over a blurred page that closes with Esc, the × button, or a click outside it. */
export function Modal({
  label,
  onClose,
  children,
  small = false,
}: {
  label: string
  onClose: () => void
  children: ReactNode
  small?: boolean // a short popup, such as a link to copy, rather than a window with the board
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    // No cleanup: leaving the page removes the dialog, and closing it would fire onClose.
    if (dialog.current && !dialog.current.open) dialog.current.showModal()
  }, [])
  return (
    <dialog
      ref={dialog}
      className={small ? 'transition-dialog transition-dialog-small' : 'transition-dialog'}
      aria-label={label}
      // a popup inside this window closing reaches here too; only this window's own close counts
      onClose={(event) => event.target === dialog.current && onClose()}
      onClick={(event) => event.target === dialog.current && onClose()}
    >
      <button type="button" className="transition-close" onClick={onClose} aria-label="Close">
        ×
      </button>
      {children}
    </dialog>
  )
}

/** Picks one of the kept takes to put between two songs. */
export function TransitionPicker({
  takes,
  from,
  to,
  onPick,
  onClose,
  problem,
}: {
  takes: KeptTake[]
  from: Song
  to: Song
  onPick: (take: KeptTake) => void
  onClose: () => void
  problem: string | null
}) {
  return (
    <Modal label="Choose a transition" onClose={onClose}>
      <h2 className="transition-title">Choose a transition</h2>
      <p className="transition-songs">
        From <strong>{from.name}</strong> into <strong>{to.name}</strong>
      </p>
      {problem && (
        <p className="notice notice-error" role="alert">
          {problem}
        </p>
      )}
      {takes.length === 0 ? (
        <div className="transition-empty">
          <p>You haven't kept any takes yet.</p>
          <Link to="/board" className="button-primary">
            Record one on The Board
          </Link>
        </div>
      ) : (
        <ul className="transition-choices">
          {takes.map((take) => (
            <li key={take.id}>
              <button type="button" className="transition-choice" onClick={() => onPick(take)}>
                <span className="transition-choice-name">{take.name}</span>
                <span className="take-hint">{takeDetails(take)}</span>
                {takeSongs(take) && <span className="take-hint">{takeSongs(take)}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}

/** The placed take: replays on the on-screen FLX4, with its sound when this browser has it. */
export function TransitionViewer({
  take,
  from,
  to,
  actions,
  below,
  onClose,
}: {
  take: KeptTake
  from: Song
  to: Song
  actions: ReactNode // buttons beside Play, such as Share, Change take or Save a copy
  below?: ReactNode // under the buttons, such as a shared link to copy
  onClose: () => void
}) {
  const { replay, report, play, stop } = useReplay()
  const player = usePlayer()
  const playing = replay?.take === take

  const playTake = () => {
    // the playlist's song and the take's sound shouldn't play over each other
    if (player.isPlaying) player.controls?.toggle()
    void play(take)
  }

  return (
    <Modal label={`Transition ${take.name}`} onClose={onClose}>
      <p className="transition-kind">Transition</p>
      <h2 className="transition-title">{take.name}</h2>
      <p className="transition-songs">
        From <strong>{from.name}</strong> into <strong>{to.name}</strong>
      </p>
      <p className="take-hint">{takeDetails(take)}</p>
      <div className="transition-controls">
        <button
          type="button"
          className="button-primary"
          onClick={() => (playing ? stop() : playTake())}
        >
          {playing ? '■ Stop' : '▶ Play'}
        </button>
        <span className="take-hint" role="status">
          {playing
            ? `${formatTime(replay.elapsedMs)} of ${formatTime(take.durationMs)}`
            : report
              ? 'Finished. Press Play to hear it again.'
              : take.sound
                ? 'Plays the mix and the moves together.'
                : 'This take has no sound, so only the moves play.'}
        </span>
        <div className="transition-actions">{actions}</div>
      </div>
      {below}
      {replay?.withSound === false && (
        <p className="notice notice-waiting">
          {take.sound?.url
            ? "This take's sound couldn't be downloaded, so only the moves play."
            : "This take's sound isn't saved in this browser, so only the moves play."}
        </p>
      )}
      <div className="transition-board">
        <Board board={replay?.board ?? take.startBoard} />
      </div>
    </Modal>
  )
}
