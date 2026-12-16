import { useRef, useState } from 'react'
import { formatTime } from '../player/time'
import { Board } from './Board'
import { RekordboxPanel } from './RekordboxPanel'
import { KeptTakes, RecordControls } from './TakePanels'
import { TakeSongsEditor, WatchRekordbox } from './TakeScreenPanels'
import type { KeptTake, ReplayReport, Take } from './takes'
import { type ConnectionStatus, type UnknownMessage, useFlx4 } from './useFlx4'
import { useRecorder } from './useRecorder'
import { useRekordboxScreen } from './useRekordboxScreen'
import { deleteSound, saveSound } from './takeSound'
import { RecordSound } from './RecordSound'
import { useSoundCapture } from './useSoundCapture'
import { useReplay } from './useReplay'
import { useTakes } from './useTakes'
import './BoardPage.css'
import { BlurIn } from '../layout/BlurIn'

function StatusBanner({ status }: { status: ConnectionStatus }) {
  switch (status.kind) {
    case 'unsupported':
      return (
        <p className="notice notice-error">
          This browser can't read MIDI controllers. Open b2b in Chrome or Edge.
        </p>
      )
    case 'requesting':
      return (
        <p className="notice notice-waiting">
          Asking to use your MIDI devices. Click <strong>Allow</strong> in the browser's prompt.
        </p>
      )
    case 'denied':
      return (
        <p className="notice notice-error">
          MIDI access is blocked. Click the icon at the left of the address bar, allow MIDI devices,
          then reload the page.
        </p>
      )
    case 'noController':
      return (
        <p className="notice notice-waiting">
          No DDJ-FLX4 found. Plug it in with its USB cable and it will connect here on its own.
          {status.otherDevices.length > 0 && (
            <> Other MIDI devices found: {status.otherDevices.join(', ')}.</>
          )}
        </p>
      )
    case 'connected':
      return (
        <p className="notice notice-success">
          <span className="status-dot" /> {status.deviceName} connected. Move any control and the
          board below follows it.
        </p>
      )
  }
}

/** Whether the last replay matched its recording, so a wrong replay can't pass unnoticed. */
function ReplayCheck({ report }: { report: ReplayReport }) {
  if (report.passed) {
    return (
      <p className="notice notice-success replay-check" role="status">
        ✓ Replay check passed: all {report.moves} moves played in order, the latest{' '}
        {report.latestMs} ms after its recorded time, and the board ended where the recording did.
      </p>
    )
  }
  return (
    <p className="notice notice-error replay-check" role="alert">
      ✗ Replay check failed: {report.problem}
    </p>
  )
}

function UnknownMessages({ messages }: { messages: UnknownMessage[] }) {
  if (messages.length === 0) return null
  return (
    <details className="unknown-messages">
      <summary>Controls the board doesn't show yet ({messages.length})</summary>
      <ul>
        {messages.map((message) => (
          <li key={`${message.receivedAt}-${message.bytes}`}>
            <code>{message.bytes}</code>
          </li>
        ))}
      </ul>
    </details>
  )
}

export function BoardPage() {
  const recorder = useRecorder()
  const { status, board, unknownMessages } = useFlx4(recorder.receive)
  const { replay, report, clearReport, play, stop: stopReplay } = useReplay()
  const { takes, loadError, keep, remove } = useTakes()
  const screen = useRekordboxScreen()
  const sound = useSoundCapture()
  const [newTake, setNewTake] = useState<Take | null>(null)
  const [readingSongs, setReadingSongs] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const boardArea = useRef<HTMLDivElement>(null)

  // The kept takes are listed below the board, which may be scrolled out of view.
  const playOnBoard = (take: Take) => {
    void play(take)
    boardArea.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  const startRecording = () => {
    stopReplay()
    clearReport()
    setMessage(null)
    recorder.start(board)
    sound.start()
    screen.startLog(performance.now())
  }

  /** Saves the take's sound and adds it to the take, if the take is still the new one. */
  const addSound = async (take: Take | null, recordingStartedAt: number | null) => {
    const captured = await sound.stop()
    if (!captured || recordingStartedAt === null) return
    if (!take) return // nothing was recorded, so the sound has no take to belong to
    const id = crypto.randomUUID()
    try {
      await saveSound(id, captured.sound)
    } catch {
      setMessage("The take's sound couldn't be saved in this browser; the moves were kept.")
      return
    }
    const offsetMs = Math.round(captured.startedAt - recordingStartedAt)
    setNewTake((current) =>
      current?.moves === take.moves ? { ...current, sound: { id, offsetMs } } : current,
    )
  }

  const stopRecording = () => {
    const recordingStartedAt = recorder.startedAt
    const take = recorder.stop(board)
    setNewTake(take)
    void addSound(take, recordingStartedAt)
    setMessage(take ? null : 'Nothing was recorded, since no control moved. Try again.')
    if (!screen.watching) return
    setReadingSongs(true)
    void screen.finishLog(take?.durationMs ?? 0, take?.moves ?? []).then((songs) => {
      setReadingSongs(false)
      if (take && songs)
        setNewTake((current) =>
          current?.moves === take.moves ? { ...current, screen: songs } : current,
        )
    })
  }

  const newTakeSongs = readingSongs ? (
    <p className="take-hint" role="status">
      Reading the songs from rekordbox…
    </p>
  ) : newTake?.screen ? (
    <TakeSongsEditor
      screen={newTake.screen}
      onChange={(songs) => setNewTake((current) => current && { ...current, screen: songs })}
    />
  ) : null

  const keepNewTake = (name: string) => {
    if (!newTake) return null
    try {
      keep(newTake, name)
    } catch (error) {
      return (error as Error).message
    }
    stopReplay()
    setNewTake(null)
    setMessage(`Kept “${name}”.`)
    return null
  }

  const discardNewTake = () => {
    stopReplay()
    if (newTake?.sound) void deleteSound(newTake.sound.id).catch(() => undefined)
    setNewTake(null)
    setMessage('Take discarded.')
  }

  const deleteTake = (take: KeptTake) => {
    if (!window.confirm(`Delete “${take.name}”? This can't be undone.`)) return
    if (replay?.take === take) stopReplay()
    try {
      remove(take.id)
      if (take.sound) void deleteSound(take.sound.id).catch(() => undefined)
      setMessage(`Deleted “${take.name}”.`)
    } catch (error) {
      setMessage((error as Error).message)
    }
  }

  return (
    <div>
      <BlurIn as="h1" className="page-title" text="~The Board" />
      <StatusBanner status={status} />
      <WatchRekordbox
        status={screen.status}
        latest={screen.latest}
        recording={recorder.startedAt !== null}
        onWatch={() => void screen.watch()}
        onStop={screen.stopWatching}
      />
      <RecordSound
        status={sound.status}
        recording={recorder.startedAt !== null}
        onShare={() => void sound.share()}
        onStop={sound.stopSharing}
      />
      <RecordControls
        connected={status.kind === 'connected'}
        recordingStartedAt={recorder.startedAt}
        newTake={newTake}
        suggestedName={`Transition ${takes.length + 1}`}
        message={message}
        playingTake={replay?.take ?? null}
        onRecord={startRecording}
        onStopRecording={stopRecording}
        onPlay={playOnBoard}
        onStopPlaying={stopReplay}
        onKeep={keepNewTake}
        onDiscard={discardNewTake}
        newTakeSongs={newTakeSongs}
      />
      <div ref={boardArea}>
        {replay && (
          <p className="replay-status" role="status">
            ▶ Replaying: {formatTime(replay.elapsedMs)} of {formatTime(replay.take.durationMs)}
            {replay.withSound === true && ', with its sound'}. The board shows the take, not your
            FLX4.
            {replay.withSound === false && " This take's sound isn't saved in this browser."}
          </p>
        )}
        {!replay && report && <ReplayCheck report={report} />}
        <Board board={replay?.board ?? board} />
      </div>
      <KeptTakes
        takes={takes}
        loadError={loadError}
        playingTake={replay?.take ?? null}
        recording={recorder.startedAt !== null}
        onPlay={playOnBoard}
        onStopPlaying={stopReplay}
        onDelete={deleteTake}
      />
      <RekordboxPanel />
      <UnknownMessages messages={unknownMessages} />
    </div>
  )
}
