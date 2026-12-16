import { describe, expect, it } from 'vitest'
import type { Song } from '../playlists/playlists'
import { embedFor } from './embeds'

const song = (url: string, source: Song['source']): Song => ({
  url,
  source,
  name: 'A song',
  artists: 'An artist',
  addedAt: '2026-10-28T00:00:00.000Z',
})

describe('playing a song inside b2b', () => {
  it('plays Spotify songs through the Spotify player', () => {
    expect(
      embedFor(song('https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC', 'spotify')),
    ).toEqual({ kind: 'spotify', uri: 'spotify:track:4uLU6hMCjMI75M1A2tKUQC' })
  })

  it('starts SoundCloud and YouTube songs as soon as their player loads', () => {
    const soundcloud = embedFor(song('https://soundcloud.com/forss/flickermood', 'soundcloud'))
    expect(soundcloud?.kind).toBe('soundcloud')
    const src = new URL((soundcloud as { src: string }).src)
    expect(src.searchParams.get('url')).toBe('https://soundcloud.com/forss/flickermood')
    expect(src.searchParams.get('auto_play')).toBe('true')

    expect(embedFor(song('https://www.youtube.com/watch?v=aqz-KE-bpKQ', 'youtube'))).toEqual({
      kind: 'youtube',
      videoId: 'aqz-KE-bpKQ',
    })
  })

  it('has no player for a saved link it cannot read', () => {
    expect(embedFor(song('not a link', 'spotify'))).toBeNull()
  })
})
