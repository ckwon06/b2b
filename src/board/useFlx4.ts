import { useEffect, useReducer, useState } from 'react'
import { applyMidiMessage, type BoardState, initialBoard } from './flx4'

export type ConnectionStatus =
  | { kind: 'unsupported' }
  | { kind: 'requesting' }
  | { kind: 'denied' }
  | { kind: 'noController'; otherDevices: string[] }
  | { kind: 'connected'; deviceName: string }

export interface UnknownMessage {
  bytes: string
  receivedAt: number
}

interface BoardWithLog {
  board: BoardState
  unknownMessages: UnknownMessage[]
}

const UNKNOWN_MESSAGES_KEPT = 6

function receive(state: BoardWithLog, message: Uint8Array): BoardWithLog {
  const { board, recognized } = applyMidiMessage(state.board, message)
  if (recognized) return { ...state, board }
  const bytes = Array.from(message, (byte) => byte.toString(16).padStart(2, '0')).join(' ')
  const unknownMessages = [{ bytes, receivedAt: Date.now() }, ...state.unknownMessages]
  return { board, unknownMessages: unknownMessages.slice(0, UNKNOWN_MESSAGES_KEPT) }
}

function isFlx4(input: MIDIInput): boolean {
  return /FLX4/i.test(input.name ?? '')
}

/**
 * Listens to a connected DDJ-FLX4 and keeps the on-screen board in step with it.
 * onMessage also hears every message, and must keep the same identity between renders.
 */
export function useFlx4(onMessage?: (message: Uint8Array, receivedAt: number) => void) {
  const [status, setStatus] = useState<ConnectionStatus>(() =>
    'requestMIDIAccess' in navigator ? { kind: 'requesting' } : { kind: 'unsupported' },
  )
  const [{ board, unknownMessages }, dispatch] = useReducer(receive, {
    board: initialBoard(),
    unknownMessages: [],
  })

  useEffect(() => {
    if (!('requestMIDIAccess' in navigator)) return
    let access: MIDIAccess | null = null
    let cancelled = false
    const receiveMessage = (event: MIDIMessageEvent) => {
      if (!event.data) return
      dispatch(event.data)
      onMessage?.(event.data, event.timeStamp)
    }

    // Listen to every FLX4 input; runs again whenever a device is plugged in or out.
    const connect = () => {
      if (!access) return
      const inputs = [...access.inputs.values()]
      const controllers = inputs.filter(isFlx4)
      for (const input of inputs) {
        input.onmidimessage = isFlx4(input) ? receiveMessage : null
      }
      setStatus(
        controllers.length > 0
          ? { kind: 'connected', deviceName: controllers[0].name ?? 'DDJ-FLX4' }
          : { kind: 'noController', otherDevices: inputs.map((input) => input.name ?? 'Unnamed') },
      )
    }

    navigator.requestMIDIAccess().then(
      (granted) => {
        if (cancelled) return
        access = granted
        access.onstatechange = connect
        connect()
      },
      () => {
        if (!cancelled) setStatus({ kind: 'denied' })
      },
    )
    return () => {
      cancelled = true
      if (!access) return
      access.onstatechange = null
      for (const input of access.inputs.values()) input.onmidimessage = null
    }
  }, [onMessage])

  return { status, board, unknownMessages }
}
