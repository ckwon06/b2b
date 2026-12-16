import { useEffect, useRef } from 'react'
import { NOTHING_PLAYED, type Playback, type PlayerEvents } from './playback'

/** The parts of YouTube's IFrame Player API that b2b uses (developers.google.com/youtube/iframe_api_reference). */
interface YouTubePlayerApi {
  playVideo: () => void
  pauseVideo: () => void
  seekTo: (seconds: number, allowSeekAhead: boolean) => void
  loadVideoById: (videoId: string) => void
  getCurrentTime: () => number
  getDuration: () => number
  getPlayerState: () => number
  destroy: () => void
}

interface YouTubeApi {
  Player: new (
    element: HTMLElement,
    options: {
      videoId: string
      width: string
      height: string
      playerVars: Record<string, string | number>
      events: {
        onReady: () => void
        onStateChange: (event: { data: number }) => void
      }
    },
  ) => YouTubePlayerApi
}

declare global {
  interface Window {
    YT?: YouTubeApi
    onYouTubeIframeAPIReady?: () => void
  }
}

const ENDED = 0
const PLAYING = 1
const BUFFERING = 3
const POSITION_EVERY_MS = 500 // YouTube has no progress event, so b2b asks this often

let youTubeApi: Promise<YouTubeApi> | null = null

function loadYouTubeApi(): Promise<YouTubeApi> {
  youTubeApi ??= new Promise((resolve) => {
    window.onYouTubeIframeAPIReady = () => window.YT && resolve(window.YT)
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    script.async = true
    document.body.append(script)
  })
  return youTubeApi
}

/**
 * YouTube's player, shown small where the cover goes (YouTube's rules don't
 * allow hiding it), and driven by b2b's own controls.
 */
export function YouTubePlayer({ videoId, ...events }: { videoId: string } & PlayerEvents) {
  const container = useRef<HTMLDivElement>(null)
  const player = useRef<YouTubePlayerApi | null>(null)
  const firstVideo = useRef(videoId)
  const callbacks = useRef(events)
  useEffect(() => {
    callbacks.current = events
  })

  // YouTube replaces the element it is given, so it gets one React doesn't manage.
  useEffect(() => {
    const element = container.current
    const host = document.createElement('div')
    element?.append(host)
    let cancelled = false
    let timer: number | undefined

    const report = () => {
      const current = player.current
      if (cancelled || !current) return
      const state = current.getPlayerState()
      const playback: Playback = {
        paused: state !== PLAYING && state !== BUFFERING,
        positionMs: current.getCurrentTime() * 1000,
        durationMs: current.getDuration() * 1000,
      }
      callbacks.current.onPlayback(playback)
    }

    void loadYouTubeApi().then((api) => {
      if (cancelled) return
      const created = new api.Player(host, {
        videoId: firstVideo.current,
        width: '100%',
        height: '100%',
        // YouTube refuses to play (error 153) unless it knows which site embeds it.
        playerVars: { autoplay: 1, playsinline: 1, rel: 0, controls: 0, origin: location.origin },
        events: {
          onReady: () => {
            player.current = created
            callbacks.current.onControls({
              toggle: () =>
                created.getPlayerState() === PLAYING ? created.pauseVideo() : created.playVideo(),
              seek: (ms) => created.seekTo(ms / 1000, true),
            })
            created.playVideo()
            timer = window.setInterval(report, POSITION_EVERY_MS)
          },
          onStateChange: ({ data }) => {
            report()
            if (data === ENDED && !cancelled) callbacks.current.onFinish()
          },
        },
      })
    })
    return () => {
      cancelled = true
      window.clearInterval(timer)
      callbacks.current.onControls(null)
      player.current?.destroy()
      player.current = null
      element?.replaceChildren()
    }
  }, [])

  useEffect(() => {
    if (videoId === firstVideo.current && !player.current) return
    callbacks.current.onPlayback(NOTHING_PLAYED)
    player.current?.loadVideoById(videoId)
  }, [videoId])

  return <div ref={container} className="player-video" />
}
