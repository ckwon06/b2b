import { describe, expect, it } from 'vitest'
import { fetchSoundCloudSong, fetchYouTubeSong, parseSongLink } from './songLinks'

const SPOTIFY_ID = '4uLU6hMCjMI75M1A2tKUQC'

describe('reading pasted song links', () => {
  it('reads Spotify song links, with or without extras', () => {
    const song = { source: 'spotify', trackId: SPOTIFY_ID }
    expect(parseSongLink(`https://open.spotify.com/track/${SPOTIFY_ID}`)).toEqual(song)
    expect(parseSongLink(` https://open.spotify.com/track/${SPOTIFY_ID}?si=abc `)).toEqual(song)
    expect(parseSongLink(`https://open.spotify.com/intl-de/track/${SPOTIFY_ID}`)).toEqual(song)
    expect(parseSongLink(`spotify:track:${SPOTIFY_ID}`)).toEqual(song)
  })

  it('reads SoundCloud song links without the tracking extras', () => {
    expect(parseSongLink('https://soundcloud.com/fredagain/places?si=123&utm_source=x')).toEqual({
      source: 'soundcloud',
      url: 'https://soundcloud.com/fredagain/places',
    })
    expect(parseSongLink('https://m.soundcloud.com/fredagain/places')).toEqual({
      source: 'soundcloud',
      url: 'https://soundcloud.com/fredagain/places',
    })
  })

  it('keeps the secret part of a private SoundCloud link', () => {
    expect(parseSongLink('https://soundcloud.com/dj/unreleased/s-AbC12?si=1')).toEqual({
      source: 'soundcloud',
      url: 'https://soundcloud.com/dj/unreleased/s-AbC12',
    })
  })

  it('says what is wrong with links that are not one song', () => {
    const problems = [
      '',
      'gecko oliver heldens',
      `https://open.spotify.com/album/${SPOTIFY_ID}`,
      `https://open.spotify.com/playlist/${SPOTIFY_ID}`,
      'https://open.spotify.com/track/short',
      'https://soundcloud.com/fredagain/sets/actual-life',
      'https://soundcloud.com/fredagain',
      'https://soundcloud.com/discover/sets/weekly',
      'https://www.youtube.com/watch?v=abc',
    ]
    for (const link of problems) expect(parseSongLink(link)).toHaveProperty('problem')
  })
})

describe('reading YouTube links', () => {
  const video = { source: 'youtube', videoId: 'aqz-KE-bpKQ' }

  it('reads every common kind of YouTube video link', () => {
    for (const link of [
      'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
      'https://www.youtube.com/watch?v=aqz-KE-bpKQ&list=RDaqz&t=42s',
      'https://youtu.be/aqz-KE-bpKQ?si=abc123',
      'https://m.youtube.com/watch?v=aqz-KE-bpKQ',
      'https://music.youtube.com/watch?v=aqz-KE-bpKQ',
      'https://www.youtube.com/shorts/aqz-KE-bpKQ',
    ]) {
      expect(parseSongLink(link)).toEqual(video)
    }
  })

  it('says what is wrong with YouTube links that are not one video', () => {
    for (const link of [
      'https://www.youtube.com/playlist?list=PL123',
      'https://www.youtube.com/@someone',
      'https://www.youtube.com/watch?v=short',
    ]) {
      expect(parseSongLink(link)).toHaveProperty('problem')
    }
  })

  it('looks up the title and channel, saved under one link per video', async () => {
    const song = await fetchYouTubeSong('aqz-KE-bpKQ', new Date('2026-10-28'), async () =>
      Response.json({ title: 'Big Buck Bunny', author_name: 'Blender', thumbnail_url: 't.jpg' }),
    )
    expect(song).toEqual({
      url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
      source: 'youtube',
      name: 'Big Buck Bunny',
      artists: 'Blender',
      imageUrl: 't.jpg',
      addedAt: '2026-10-28T00:00:00.000Z',
    })
  })
})

describe('looking up SoundCloud songs', () => {
  const respond = (status: number, body: unknown) => async () =>
    new Response(JSON.stringify(body), { status })

  it('splits the title SoundCloud sends into song and artist', async () => {
    const song = await fetchSoundCloudSong(
      'https://soundcloud.com/fredagain/places',
      new Date('2026-10-27'),
      respond(200, {
        title: 'places by Fred again..',
        author_name: 'Fred again..',
        thumbnail_url: 'art.jpg',
      }),
    )
    expect(song).toEqual({
      url: 'https://soundcloud.com/fredagain/places',
      source: 'soundcloud',
      name: 'places',
      artists: 'Fred again..',
      imageUrl: 'art.jpg',
      addedAt: '2026-10-27T00:00:00.000Z',
    })
  })

  it('explains a song SoundCloud cannot find', async () => {
    await expect(
      fetchSoundCloudSong('https://soundcloud.com/a/b', new Date(), respond(404, {})),
    ).rejects.toThrow(/couldn't find/)
  })
})
