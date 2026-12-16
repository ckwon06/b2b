/** What every service's player reports to b2b's bar, so all of them share one set of controls. */

export interface Playback {
  paused: boolean
  positionMs: number
  durationMs: number
}

export interface PlaybackControls {
  toggle: () => void
  seek: (ms: number) => void
}

/** What the bar gives each service's player. */
export interface PlayerEvents {
  onPlayback: (playback: Playback) => void
  /** The player is ready to be controlled, or null once it stops being (the song changed). */
  onControls: (controls: PlaybackControls | null) => void
  onFinish: () => void
}

export const NOTHING_PLAYED: Playback = { paused: true, positionMs: 0, durationMs: 0 }

/**
 * Whether a song just ended, from two reports in a row. Spotify has no "ended"
 * event: at the end it either keeps saying it is playing while it sits on the
 * last moment, or pauses there, or pauses and jumps back to the start.
 */
export function justFinished(before: Playback, now: Playback): boolean {
  if (before.paused || now.durationMs === 0) return false
  const atEnd = (ms: number) => ms >= now.durationMs - 300
  const nearEnd = (ms: number) => ms >= now.durationMs - 1500
  if (!now.paused) return atEnd(now.positionMs) && !atEnd(before.positionMs)
  return nearEnd(now.positionMs) || (now.positionMs === 0 && nearEnd(before.positionMs))
}
