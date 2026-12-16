import { useCallback, useEffect, useRef, useState } from 'react'
import { grabFrame, readFrame } from './readRekordboxScreen'
import {
  finishScreenLog,
  logRead,
  newScreenLog,
  type ScreenLog,
  type ScreenRead,
  type TakeScreen,
} from './rekordboxScreen'
import type { RecordedMove } from './takes'

export type WatchStatus =
  { kind: 'off' } | { kind: 'asking' } | { kind: 'watching' } | { kind: 'problem'; message: string }

/** How often the screen is read while recording, and while only watching. */
const RECORDING_READ_MS = 1000
const IDLE_READ_MS = 2500

/**
 * Watches the rekordbox window, shared through the browser's screen picker, and
 * reads it about once a second while a take records (less often otherwise, just
 * to show what b2b sees).
 */
export function useRekordboxScreen() {
  const [status, setStatus] = useState<WatchStatus>({ kind: 'off' })
  const [latest, setLatest] = useState<ScreenRead | null>(null)
  const video = useRef<HTMLVideoElement | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const log = useRef<ScreenLog | null>(null)
  // Reads run one after another, in the order their frames were grabbed.
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const pending = useRef(0)
  const lastReadAt = useRef(0)

  /** Grabs a frame now and reads it once earlier reads finish. Logs it if a take is recording. */
  const readNow = useCallback((logIt: boolean): Promise<ScreenRead | null> => {
    const source = video.current
    if (!source || source.videoWidth === 0) return Promise.resolve(null)
    const atMs = performance.now()
    const frame = grabFrame(source)
    lastReadAt.current = atMs
    pending.current += 1
    const read = queue.current.then(async () => {
      try {
        const screen = await readFrame(frame, atMs)
        setLatest(screen)
        if (logIt && log.current) log.current = logRead(log.current, screen)
        return screen
      } catch {
        setStatus({ kind: 'problem', message: "b2b couldn't read the rekordbox window." })
        return null
      } finally {
        pending.current -= 1
      }
    })
    queue.current = read
    return read
  }, [])

  const stopWatching = useCallback(() => {
    for (const track of stream.current?.getTracks() ?? []) track.stop()
    stream.current = null
    if (video.current) video.current.srcObject = null
    video.current = null
    log.current = null
    setLatest(null)
    setStatus({ kind: 'off' })
  }, [])

  const watch = async () => {
    setStatus({ kind: 'asking' })
    try {
      const shared = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: 'window', frameRate: 5 },
        audio: false,
      })
      const element = document.createElement('video')
      element.muted = true
      element.playsInline = true
      element.srcObject = shared
      await element.play()
      // Sharing can end from the browser's own "Stop sharing" bar.
      shared.getVideoTracks()[0]?.addEventListener('ended', stopWatching)
      stream.current = shared
      video.current = element
      setStatus({ kind: 'watching' })
    } catch (error) {
      const denied = error instanceof DOMException && error.name === 'NotAllowedError'
      setStatus(
        denied
          ? { kind: 'off' } // closing the picker is a choice, not a problem
          : { kind: 'problem', message: "The rekordbox window couldn't be shared." },
      )
    }
  }

  const watching = status.kind === 'watching'

  useEffect(() => {
    if (!watching) return
    const timer = setInterval(() => {
      const every = log.current ? RECORDING_READ_MS : IDLE_READ_MS
      if (pending.current > 0 || performance.now() - lastReadAt.current < every - 50) return
      void readNow(true)
    }, 250)
    return () => clearInterval(timer)
  }, [watching, readNow])

  useEffect(() => () => stopWatching(), [stopWatching])

  /** Starts logging what changes on screen, from a take that started at startedAt. */
  const startLog = (startedAt: number) => {
    if (!video.current) return
    log.current = newScreenLog(startedAt)
    void readNow(true)
  }

  /** Ends the log with one last read, and gives the take's songs and changes. */
  const finishLog = async (
    durationMs: number,
    moves: RecordedMove[],
  ): Promise<TakeScreen | null> => {
    if (!log.current) return null
    const last = await readNow(false) // waits for every earlier read too
    const finished = log.current
    log.current = null
    return finished ? finishScreenLog(finished, last, durationMs, moves) : null
  }

  return { status, latest, watching, watch, stopWatching, startLog, finishLog }
}
