import { useCallback, useEffect, useRef, useState } from 'react'
import { soundFormat } from './takeSound'

export type SoundStatus =
  { kind: 'off' } | { kind: 'asking' } | { kind: 'on' } | { kind: 'problem'; message: string }

/** A finished recording of the computer's sound, and when it began (performance.now time). */
export interface CapturedSound {
  sound: Blob
  startedAt: number
}

const NO_SOUND =
  "Chrome didn't share any sound. Share again, pick Entire Screen, and turn on “Also share system audio”."

/**
 * Hears what the computer is playing (rekordbox) through Chrome's screen share with system
 * audio, and records it while a take records. Browsers can only capture another app's sound
 * this way; the shared picture itself is never used.
 */
export function useSoundCapture() {
  const [status, setStatus] = useState<SoundStatus>({ kind: 'off' })
  const stream = useRef<MediaStream | null>(null)
  const recorder = useRef<MediaRecorder | null>(null)
  const chunks = useRef<Blob[]>([])
  const startedAt = useRef(0)

  const stopSharing = useCallback(() => {
    if (recorder.current?.state === 'recording') recorder.current.stop()
    recorder.current = null
    for (const track of stream.current?.getTracks() ?? []) track.stop()
    stream.current = null
    setStatus({ kind: 'off' })
  }, [])

  useEffect(() => () => stopSharing(), [stopSharing])

  const share = async () => {
    setStatus({ kind: 'asking' })
    try {
      // systemAudio and the screen preference are Chrome options newer than the DOM types
      const shared = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: 'monitor', frameRate: 1 },
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        systemAudio: 'include',
      } as DisplayMediaStreamOptions)
      const sound = shared.getAudioTracks()
      if (sound.length === 0) {
        for (const track of shared.getTracks()) track.stop()
        setStatus({ kind: 'problem', message: NO_SOUND })
        return
      }
      // Sharing can end from Chrome's own "Stop sharing" bar.
      for (const track of shared.getTracks()) track.addEventListener('ended', stopSharing)
      stream.current = shared
      setStatus({ kind: 'on' })
    } catch (error) {
      const denied = error instanceof DOMException && error.name === 'NotAllowedError'
      setStatus(
        denied
          ? { kind: 'off' } // closing the picker is a choice, not a problem
          : { kind: 'problem', message: "The computer's sound couldn't be shared." },
      )
    }
  }

  /** Starts recording the sound, if it is being shared. */
  const start = () => {
    const shared = stream.current
    if (!shared) return
    const mimeType = soundFormat((type) => MediaRecorder.isTypeSupported(type))
    const next = new MediaRecorder(new MediaStream(shared.getAudioTracks()), { mimeType })
    chunks.current = []
    next.addEventListener('dataavailable', (event) => {
      if (event.data.size > 0) chunks.current.push(event.data)
    })
    next.addEventListener('start', () => {
      startedAt.current = performance.now()
    })
    startedAt.current = performance.now()
    next.start()
    recorder.current = next
  }

  /** Ends the recording; the sound, or null if none was recording. */
  const stop = (): Promise<CapturedSound | null> => {
    const current = recorder.current
    recorder.current = null
    if (!current || current.state !== 'recording') return Promise.resolve(null)
    return new Promise((resolve) => {
      current.addEventListener(
        'stop',
        () => {
          const sound = new Blob(chunks.current, { type: current.mimeType })
          resolve(sound.size > 0 ? { sound, startedAt: startedAt.current } : null)
        },
        { once: true },
      )
      current.stop()
    })
  }

  return { status, on: status.kind === 'on', share, stopSharing, start, stop }
}
