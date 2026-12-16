import { useEffect, useRef } from 'react'
import { NOTHING_PLAYED, type Playback, type PlayerEvents } from './playback'

/** The parts of SoundCloud's Widget API that b2b uses (developers.soundcloud.com/docs/api/html5-widget). */
interface SoundCloudWidget {
  bind: (event: string, listener: (progress?: { currentPosition: number }) => void) => void
  getDuration: (callback: (ms: number) => void) => void
  toggle: () => void
  seekTo: (ms: number) => void
}

interface SoundCloudApi {
  Widget: ((iframe: HTMLIFrameElement) => SoundCloudWidget) & {
    Events: Record<'READY' | 'PLAY' | 'PAUSE' | 'FINISH' | 'PLAY_PROGRESS', string>
  }
}

declare global {
  interface Window {
    SC?: SoundCloudApi
  }
}

let soundCloudApi: Promise<SoundCloudApi> | null = null

function loadSoundCloudApi(): Promise<SoundCloudApi> {
  soundCloudApi ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://w.soundcloud.com/player/api.js'
    script.onload = () => (window.SC ? resolve(window.SC) : reject(new Error('No SoundCloud API')))
    script.onerror = () => reject(new Error("Couldn't load SoundCloud's player"))
    document.body.append(script)
  })
  return soundCloudApi
}

interface SoundCloudPlayerProps extends PlayerEvents {
  src: string
  title: string
}

/**
 * SoundCloud's player, kept out of sight: b2b's own bar shows the song and its
 * controls, and drives this player through SoundCloud's Widget API.
 */
export function SoundCloudPlayer({
  src,
  title,
  onPlayback,
  onControls,
  onFinish,
}: SoundCloudPlayerProps) {
  const iframe = useRef<HTMLIFrameElement>(null)
  // Kept in a ref so the widget's listeners always call the latest callbacks.
  const callbacks = useRef({ onPlayback, onControls, onFinish })
  useEffect(() => {
    callbacks.current = { onPlayback, onControls, onFinish }
  })

  useEffect(() => {
    const element = iframe.current
    if (!element) return
    let cancelled = false
    let playback: Playback = NOTHING_PLAYED
    const report = (change: Partial<Playback>) => {
      playback = { ...playback, ...change }
      if (!cancelled) callbacks.current.onPlayback(playback)
    }

    void loadSoundCloudApi().then((api) => {
      if (cancelled) return
      const widget = api.Widget(element)
      const { Events } = api.Widget
      widget.bind(Events.READY, () => {
        widget.getDuration((durationMs) => report({ durationMs }))
        callbacks.current.onControls({
          toggle: () => widget.toggle(),
          seek: (ms) => widget.seekTo(ms),
        })
      })
      widget.bind(Events.PLAY, () => report({ paused: false }))
      widget.bind(Events.PAUSE, () => report({ paused: true }))
      widget.bind(Events.PLAY_PROGRESS, (progress) =>
        report({ positionMs: progress?.currentPosition ?? playback.positionMs }),
      )
      widget.bind(Events.FINISH, () => {
        report({ paused: true })
        if (!cancelled) callbacks.current.onFinish()
      })
    })
    return () => {
      cancelled = true
      callbacks.current.onControls(null)
    }
  }, [src])

  return (
    <iframe
      ref={iframe}
      key={src}
      src={src}
      title={title}
      className="hidden-player"
      allow="autoplay; encrypted-media"
    />
  )
}
