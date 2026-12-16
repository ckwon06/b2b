import { useCallback, useRef, useState } from 'react'
import type { BoardState } from './flx4'
import { type RecordedMove, type Take, toMove } from './takes'

interface Recording {
  startedAt: number
  startBoard: BoardState
  moves: RecordedMove[]
}

/** Records the FLX4's messages, with their timing, between start and stop. */
export function useRecorder() {
  const recording = useRef<Recording | null>(null)
  const [startedAt, setStartedAt] = useState<number | null>(null)

  const receive = useCallback((message: Uint8Array, receivedAt: number) => {
    const current = recording.current
    if (!current) return
    const move = toMove(receivedAt - current.startedAt, message)
    if (move) current.moves.push(move)
  }, [])

  const start = (startBoard: BoardState) => {
    const now = performance.now()
    recording.current = { startedAt: now, startBoard, moves: [] }
    setStartedAt(now)
  }

  /** Ends the recording with the board as it is now; the take, or null if no control moved. */
  const stop = (endBoard: BoardState): Take | null => {
    const finished = recording.current
    recording.current = null
    setStartedAt(null)
    if (!finished || finished.moves.length === 0) return null
    return {
      startBoard: finished.startBoard,
      durationMs: Math.round(performance.now() - finished.startedAt),
      moves: finished.moves,
      endBoard,
    }
  }

  return { startedAt, receive, start, stop }
}
