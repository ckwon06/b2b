import type { Song } from '../playlists/playlists'
import { CAN_DOWNLOAD, convertToMp3 } from '../playlists/youtubeDownload'
import { analyzeAudio } from './analyzeAudio'
import { lookUpMusicInfo } from './getSongBpm'
import type { MusicInfo } from './musicInfo'

export const GETSONGBPM_KEY: string | undefined = import.meta.env.VITE_GETSONGBPM_API_KEY

/** The song's 30-second Deezer preview, through b2b's server function; null if Deezer has none. */
async function previewAudio(song: Song): Promise<ArrayBuffer | null> {
  const params = new URLSearchParams({ title: song.name, artists: song.artists })
  const response = await fetch(`/api/preview-audio?${params}`)
  if (response.status === 404) return null
  if (!response.ok) throw new Error("The song's preview couldn't be fetched to measure it.")
  return response.arrayBuffer()
}

/**
 * A song's tempo and key: looked up on GetSongBPM first (when b2b has its key),
 * then measured from the audio. YouTube and SoundCloud songs are measured from
 * the song itself when the download server on this computer is running, which
 * covers bootlegs and edits that no store sells. Otherwise, and for Spotify
 * songs, from the 30-second Deezer preview of the same song. Returns
 * { from: 'none' } when nothing has the song. Throws an Error with a message
 * when a step can't run.
 */
export async function findMusicInfo(song: Song): Promise<MusicInfo | null> {
  const found = GETSONGBPM_KEY ? await lookUpMusicInfo(song, GETSONGBPM_KEY) : null
  if (found) return found

  if (song.source !== 'spotify' && CAN_DOWNLOAD) {
    try {
      const link = await convertToMp3(song)
      const response = await fetch(link)
      if (response.ok) return await analyzeAudio(await response.arrayBuffer())
    } catch {
      // The download server isn't running: the Deezer preview below is the next best thing.
    }
  }

  const preview = await previewAudio(song)
  return preview ? analyzeAudio(preview) : { from: 'none' }
}
