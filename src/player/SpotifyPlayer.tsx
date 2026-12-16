import { useEffect, useRef } from 'react'
import { justFinished, NOTHING_PLAYED, type Playback, type PlayerEvents } from './playback'

/** The parts of Spotify's iFrame API that b2b uses (developer.spotify.com/documentation/embeds). */
interface SpotifyPlaybackUpdate {
  data: { isPaused: boolean; position: number; duration: number }
}

interface SpotifyController {
  loadUri: (uri: string) => void
  play: () => void
  togglePlay: () => void
  seek: (seconds: number) => void
  addListener: (event: 'playback_update', listener: (update: SpotifyPlaybackUpdate) => void) => void
  destroy: () => void
}

interface SpotifyIFrameApi {
  createController: (
    element: HTMLElement,
    options: { uri: string; width: string; height: number },
    ready: (controller: SpotifyController) => void,
  ) => void
}

declare global {
  interface Window {
    onSpotifyIframeApiReady?: (api: SpotifyIFrameApi) => void
  }
}

let spotifyApi: Promise<SpotifyIFrameApi> | null = null

function loadSpotifyApi(): Promise<SpotifyIFrameApi> {
  spotifyApi ??= new Promise((resolve) => {
    window.onSpotifyIframeApiReady = resolve
    const script = document.createElement('script')
    script.src = 'https://open.spotify.com/embed/iframe-api/v1'
    script.async = true
    document.body.append(script)
  })
  return spotifyApi
}

/**
 * Spotify's player, kept out of sight: b2b's bar shows the song and its
 * controls, and drives this player through Spotify's iFrame API.
 */
export function SpotifyPlayer({ uri, ...events }: { uri: string } & PlayerEvents) {
  const container = useRef<HTMLDivElement>(null)
  const controller = useRef<SpotifyController | null>(null)
  const firstUri = useRef(uri)
  const last = useRef<Playback>(NOTHING_PLAYED)
  // Kept in a ref so Spotify's listener always calls the latest callbacks.
  const callbacks = useRef(events)
  useEffect(() => {
    callbacks.current = events
  })

  // Spotify replaces the element it is given, so it gets one React doesn't manage.
  useEffect(() => {
    const element = container.current
    const host = document.createElement('div')
    element?.append(host)
    let cancelled = false
    void loadSpotifyApi().then((api) => {
      if (cancelled) return
      api.createController(host, { uri: firstUri.current, width: '100%', height: 80 }, (ready) => {
        controller.current = ready
        ready.addListener('playback_update', ({ data }) => {
          if (cancelled) return
          const now = {
            paused: data.isPaused,
            positionMs: data.position,
            durationMs: data.duration,
          }
          const finished = justFinished(last.current, now)
          last.current = now
          callbacks.current.onPlayback(now)
          if (finished) callbacks.current.onFinish()
        })
        callbacks.current.onControls({
          toggle: () => ready.togglePlay(),
          seek: (ms) => ready.seek(ms / 1000),
        })
        ready.play()
      })
    })
    return () => {
      cancelled = true
      callbacks.current.onControls(null)
      controller.current?.destroy()
      controller.current = null
      element?.replaceChildren()
    }
  }, [])

  useEffect(() => {
    if (uri === firstUri.current && !controller.current) return
    last.current = NOTHING_PLAYED
    callbacks.current.onPlayback(NOTHING_PLAYED)
    controller.current?.loadUri(uri)
    controller.current?.play()
  }, [uri])

  return <div ref={container} className="hidden-player" aria-hidden="true" />
}
