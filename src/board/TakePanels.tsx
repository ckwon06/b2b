import { type FormEvent, type ReactNode, useEffect, useState } from 'react'
import { formatTime } from '../player/time'
import { checkTakeName, type KeptTake, MAX_TAKE_NAME_LENGTH, type Take } from './takes'
import { TakeSongs } from './TakeScreenPanels'
import { BlurIn } from '../layout/BlurIn'

const CLOCK_TICK_MS = 250
const createdFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

function RecordingClock({ startedAt }: { startedAt: number }) {
  const [now, setNow] = useState(startedAt)
  useEffect(() => {
    const timer = setInterval(() => setNow(performance.now()), CLOCK_TICK_MS)
    return () => clearInterval(timer)
  }, [])
  return <span className="take-clock">{formatTime(now - startedAt)}</span>
}

/** A button that plays a take, or stops it while it is the one playing. */
function PlayButton({
  take,
  playing,
  disabled,
  onPlay,
  onStop,
}: {
  take: Take
  playing: boolean
  disabled?: boolean
  onPlay: (take: Take) => void
  onStop: () => void
}) {
  return (
    <button
      type="button"
      className="button-secondary"
      disabled={disabled}
      onClick={() => (playing ? onStop() : onPlay(take))}
    >
      {playing ? '■ Stop' : '▶ Play'}
    </button>
  )
}

function NewTake({
  take,
  suggestedName,
  playing,
  onPlay,
  onStopPlaying,
  onKeep,
  onDiscard,
  songs,
}: {
  take: Take
  suggestedName: string
  playing: boolean
  onPlay: (take: Take) => void
  onStopPlaying: () => void
  onKeep: (name: string) => string | null // what went wrong, if anything
  onDiscard: () => void
  songs: ReactNode
}) {
  const [name, setName] = useState(suggestedName)
  const [problem, setProblem] = useState<string | null>(null)

  const keep = (event: FormEvent) => {
    event.preventDefault()
    const checked = checkTakeName(name)
    setProblem('problem' in checked ? checked.problem : onKeep(checked.name))
  }

  return (
    <form className="new-take" onSubmit={keep} noValidate>
      <p className="new-take-title">
        New take · {formatTime(take.durationMs)}
        {take.sound && ' · with sound'}
      </p>
      <div className="take-controls">
        <PlayButton take={take} playing={playing} onPlay={onPlay} onStop={onStopPlaying} />
        <label className="take-name">
          <span>Name</span>
          <input
            value={name}
            maxLength={MAX_TAKE_NAME_LENGTH + 1}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={problem !== null}
          />
        </label>
        <button className="button-primary">Keep</button>
        <button type="button" className="button-secondary" onClick={onDiscard}>
          Discard
        </button>
      </div>
      {problem && (
        <p className="form-problem" role="alert">
          {problem}
        </p>
      )}
      {songs}
    </form>
  )
}

export interface RecordControlsProps {
  connected: boolean
  recordingStartedAt: number | null
  newTake: Take | null
  suggestedName: string
  message: string | null
  playingTake: Take | null
  onRecord: () => void
  onStopRecording: () => void
  onPlay: (take: Take) => void
  onStopPlaying: () => void
  onKeep: (name: string) => string | null
  onDiscard: () => void
  newTakeSongs: ReactNode // the new take's songs from rekordbox, if its window is shared
}

/** Record, then Play back, then Keep or Discard. */
export function RecordControls({
  connected,
  recordingStartedAt,
  newTake,
  suggestedName,
  message,
  playingTake,
  onRecord,
  onStopRecording,
  onPlay,
  onStopPlaying,
  onKeep,
  onDiscard,
  newTakeSongs,
}: RecordControlsProps) {
  return (
    <section className="take-panel" aria-label="Record a transition">
      {newTake ? (
        <NewTake
          take={newTake}
          suggestedName={suggestedName}
          playing={playingTake === newTake}
          onPlay={onPlay}
          onStopPlaying={onStopPlaying}
          onKeep={onKeep}
          onDiscard={onDiscard}
          songs={newTakeSongs}
        />
      ) : recordingStartedAt !== null ? (
        <div className="take-controls">
          <button className="button-primary" onClick={onStopRecording}>
            ■ Stop
          </button>
          <span className="take-recording" role="status">
            <span className="take-recording-dot" /> Recording
          </span>
          <RecordingClock startedAt={recordingStartedAt} />
          <span className="take-hint">Stay on this page until you press Stop.</span>
        </div>
      ) : (
        <div className="take-controls">
          <button className="button-primary" onClick={onRecord} disabled={!connected}>
            ● Record
          </button>
          <span className="take-hint">
            {connected
              ? 'Press Record, mix your transition on the FLX4, then press Stop.'
              : 'Connect your FLX4 to record a transition.'}
          </span>
        </div>
      )}
      {message && (
        <p className="notice take-message" role="status">
          {message}
        </p>
      )}
    </section>
  )
}

/** The takes the user kept, each of which can replay on the board. */
export function KeptTakes({
  takes,
  loadError,
  playingTake,
  recording,
  onPlay,
  onStopPlaying,
  onDelete,
}: {
  takes: KeptTake[]
  loadError: string | null
  playingTake: Take | null
  recording: boolean
  onPlay: (take: Take) => void
  onStopPlaying: () => void
  onDelete: (take: KeptTake) => void
}) {
  return (
    <section className="kept-takes" aria-labelledby="kept-takes-title">
      <BlurIn id="kept-takes-title" text="~Your takes" />
      {loadError && (
        <p className="notice notice-error" role="alert">
          {loadError}
        </p>
      )}
      {takes.length === 0 && !loadError ? (
        <p className="take-hint">No takes yet. The transitions you keep show up here.</p>
      ) : (
        <ul>
          {takes.map((take) => (
            <li key={take.id} className="kept-take">
              <span className="kept-take-name">{take.name}</span>
              <span className="take-hint">
                {createdFormat.format(new Date(take.createdAt))} · {formatTime(take.durationMs)}
                {take.sound && ' · with sound'}
              </span>
              {take.screen && <TakeSongs screen={take.screen} />}
              <span className="kept-take-actions">
                <PlayButton
                  take={take}
                  playing={playingTake === take}
                  disabled={recording}
                  onPlay={onPlay}
                  onStop={onStopPlaying}
                />
                <button className="button-secondary button-danger" onClick={() => onDelete(take)}>
                  Delete
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
