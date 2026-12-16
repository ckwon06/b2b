import { describe, expect, it } from 'vitest'
import type { Song } from './playlists'
import { convertToMp3, mp3FileName } from './youtubeDownload'

const song: Song = {
  url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
  source: 'youtube',
  name: 'Big Buck Bunny: 60fps / 4K?',
  artists: 'Blender',
  addedAt: '2026-10-28T00:00:00.000Z',
}

describe('downloading YouTube songs for rekordbox', () => {
  it('names the MP3 after the artist and song, without characters files cannot have', () => {
    expect(mp3FileName(song)).toBe('Blender - Big Buck Bunny 60fps 4K.mp3')
  })

  it('returns the download link for the converted MP3', async () => {
    const link = await convertToMp3(song, async () => Response.json({ token: 'abc-123' }))
    expect(link).toBe('/yt-audio/download?token=abc-123')
  })

  it('passes on why a video could not be converted', async () => {
    const failing = async () =>
      Response.json({ error: 'Failed to download or convert audio.' }, { status: 500 })
    await expect(convertToMp3(song, failing)).rejects.toThrow(/couldn't be converted/)
  })

  it('says how to start the download server when it is not running', async () => {
    const proxyError = async () => new Response('', { status: 500 })
    await expect(convertToMp3(song, proxyError)).rejects.toThrow(/npm run yt-audio/)
  })
})
