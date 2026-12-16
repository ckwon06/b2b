import type { MusicalKey } from './keys'

/** A song's tempo and key, and where b2b got them. */
export type MusicInfo =
  { bpm?: number; key?: MusicalKey; from: 'GetSongBPM' | 'audio' } | { from: 'none' } // looked for and not found

/** Tempos as DJs count them: half- and double-time readings folded into 75–180 BPM. */
export function djTempo(bpm: number): number {
  let tempo = bpm
  while (tempo > 0 && tempo < 75) tempo *= 2
  while (tempo >= 180) tempo /= 2
  return Math.round(tempo)
}
