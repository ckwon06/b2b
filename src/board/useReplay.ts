import { useEffect, useRef, useState } from 'react'
import type { BoardState } from './flx4'
import { fetchSound, loadSound, replayTimeFromSound, soundIsDue } from './takeSound'
import { checkReplay, newReplay, replayFrame, type ReplayReport, type Take } from './takes'

interface Replay {
  take: Take
  board: BoardState
  elapsedMs: number
  /** Whether the take's sound is playing along; null if it has none, false if it couldn't load. */
  withSound: boolean | null
}

/**
 * Plays a take back as a board that changes over time, once per screen frame, with the
 * take's sound when it has one. The sound sets the pace, so what you hear and see stay in
 * step. When a replay reaches the end, it is checked against the recording.
 */
export function useReplay() {
  const [replay, setReplay] = useState<Replay | null>(null)
  const [report, setReport] = useState<ReplayReport | null>(null)
  const frame = useRef(0)
  const audio = useRef<HTMLAudioElement | null>(null)
  const playing = useRef(0) // which play() call is current, so a slow sound load can't restart an old one

  const stopSound = () => {
    const current = audio.current
    audio.current = null
    if (!current) return
    current.pause()
    URL.revokeObjectURL(current.src)
  }

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current)
      stopSound()
    },
    [],
  )

  const stop = () => {
    playing.current += 1
    cancelAnimationFrame(frame.current)
    stopSound()
    setReplay(null)
  }

  const play = async (take: Take) => {
    stop()
    const thisPlay = playing.current
    setReport(null)

    let sound: HTMLAudioElement | null = null
    if (take.sound) {
      const saved = await (
        take.sound.url ? fetchSound(take.sound.url) : loadSound(take.sound.id)
      ).catch(() => null)
      if (thisPlay !== playing.current) return
      if (saved) sound = new Audio(URL.createObjectURL(saved))
    }
    audio.current = sound
    const offsetMs = take.sound?.offsetMs ?? 0
    const withSound = take.sound ? sound !== null : null

    let soundStarted = false
    let elapsedMs = 0
    let lastNow: number | null = null
    let progress = newReplay(take)
    setReplay({ take, board: progress.board, elapsedMs: 0, withSound })

    const step = (now: number) => {
      const frameMs = lastNow === null ? 0 : now - lastNow
      lastNow = now
      const playingSound = soundStarted ? sound : null
      const audible = playingSound !== null && !playingSound.paused && playingSound.currentTime > 0
      const waitingForSound = playingSound !== null && !playingSound.ended && !audible
      if (audible) {
        elapsedMs = replayTimeFromSound(playingSound.currentTime, offsetMs, elapsedMs)
      } else if (!waitingForSound) {
        // before the sound is due, or after it ends, the screen's clock keeps the board going
        elapsedMs += frameMs
      }
      if (sound && !soundStarted && soundIsDue(elapsedMs, offsetMs)) {
        soundStarted = true
        void sound.play().catch(() => {
          soundStarted = false
          sound = null // couldn't play: carry on silently on the screen's clock
          setReplay((current) => current && { ...current, withSound: false })
        })
      }
      progress = replayFrame(take, progress, elapsedMs)
      if (progress.finished) {
        stopSound()
        setReplay(null)
        setReport(checkReplay(take, progress.applied, progress.board))
        return
      }
      setReplay((current) => current && { ...current, board: progress.board, elapsedMs })
      frame.current = requestAnimationFrame(step)
    }
    frame.current = requestAnimationFrame(step)
  }

  return { replay, report, clearReport: () => setReport(null), play, stop }
}
