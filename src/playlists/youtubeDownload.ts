/**
 * Saving a YouTube song as an MP3 for rekordbox, which can't stream YouTube, and
 * getting a YouTube or SoundCloud song's audio so b2b can measure its tempo and key.
 *
 * The conversion runs in yt-audio-api on this computer (npm run yt-audio), which
 * the dev server reaches at /yt-audio (see vite.config.ts). It isn't part of a
 * hosted b2b, so the button explains how to start it when it can't be reached.
 */

import type { Song } from './playlists'

export const DOWNLOAD_SERVER = '/yt-audio'

/** Whether the download server can be reached: only when b2b runs on this computer (npm run dev). */
export const CAN_DOWNLOAD = import.meta.env.DEV

/** A file name for the MP3, without characters macOS or Windows refuse. */
export function mp3FileName(song: Song): string {
  const name = `${song.artists} - ${song.name}`.replace(/[\\/:*?"<>|]+/g, ' ').trim()
  return `${name.replace(/\s+/g, ' ').slice(0, 150)}.mp3`
}

/**
 * Converts a YouTube or SoundCloud song and returns the link its MP3 downloads
 * from (valid for 5 minutes).
 * Throws an Error with a message for the user if it can't.
 */
export async function convertToMp3(song: Song, fetchJson = fetch): Promise<string> {
  let response: Response
  try {
    response = await fetchJson(`${DOWNLOAD_SERVER}/?url=${encodeURIComponent(song.url)}`)
  } catch {
    throw new Error(notRunning)
  }
  const body: { token?: string; error?: string } | null = await response.json().catch(() => null)
  if (body?.token) return `${DOWNLOAD_SERVER}/download?token=${encodeURIComponent(body.token)}`
  if (body?.error) throw new Error(`The song couldn't be converted: ${body.error}`)
  throw new Error(notRunning)
}

const notRunning =
  "The download server isn't running. Start it with npm run yt-audio (see the README), then try again."
