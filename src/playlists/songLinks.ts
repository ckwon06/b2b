/**
 * Reading a pasted Spotify, SoundCloud or YouTube song link.
 *
 * Spotify songs are looked up through the signed-in Spotify account.
 * SoundCloud and YouTube songs come from their public oEmbed endpoints, which
 * need no account (SoundCloud's full API now needs a paid Artist Pro plan).
 */

import type { Song } from './playlists'

export type SongLink =
  | { source: 'spotify'; trackId: string }
  | { source: 'soundcloud'; url: string }
  | { source: 'youtube'; videoId: string }

const SPOTIFY_ID = /^[0-9A-Za-z]{22}$/
const SOUNDCLOUD_HOSTS = ['soundcloud.com', 'www.soundcloud.com', 'm.soundcloud.com']
// The first part of a soundcloud.com path that is a SoundCloud page, not an artist.
const SOUNDCLOUD_PAGES = ['discover', 'search', 'stream', 'you', 'upload', 'charts', 'feed']
const YOUTUBE_ID = /^[\w-]{11}$/
const YOUTUBE_HOSTS = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com']
const ONE_SONG = 'Paste a link to one song.'

/** Which song a pasted link points to, or a message saying what is wrong with it. */
export function parseSongLink(raw: string): SongLink | { problem: string } {
  const text = raw.trim()
  if (text.length === 0) return { problem: 'Paste a Spotify, SoundCloud or YouTube song link.' }

  const uri = text.match(/^spotify:(\w+):(\w+)$/)
  if (uri) return spotifyLink(uri[1], uri[2])

  let url: URL
  try {
    url = new URL(text)
  } catch {
    return {
      problem: "That isn't a link. Copy the song's link from Spotify, SoundCloud or YouTube.",
    }
  }
  const parts = url.pathname.split('/').filter(Boolean)

  if (url.hostname === 'open.spotify.com') {
    // Links shared outside the US can start with a language, as in /intl-de/track/….
    if (parts[0]?.startsWith('intl-')) parts.shift()
    return spotifyLink(parts[0] ?? '', parts[1] ?? '')
  }
  if (url.hostname === 'spotify.link') {
    return { problem: 'Open that short link first, then copy the full open.spotify.com link.' }
  }
  if (url.hostname === 'on.soundcloud.com') {
    return { source: 'soundcloud', url: `https://on.soundcloud.com/${parts.join('/')}` }
  }
  if (SOUNDCLOUD_HOSTS.includes(url.hostname)) {
    if (parts.length < 2 || SOUNDCLOUD_PAGES.includes(parts[0])) {
      return { problem: `That's a SoundCloud page, not a song. ${ONE_SONG}` }
    }
    if (parts[1] === 'sets') return { problem: `That's a SoundCloud playlist. ${ONE_SONG}` }
    // A private song's link ends in its secret token, as in /artist/song/s-AbC12.
    const kept =
      parts.length > 2 && parts[2].startsWith('s-') ? parts.slice(0, 3) : parts.slice(0, 2)
    return { source: 'soundcloud', url: `https://soundcloud.com/${kept.join('/')}` }
  }
  if (url.hostname === 'youtu.be') return youtubeLink(parts[0] ?? '')
  if (YOUTUBE_HOSTS.includes(url.hostname)) {
    if (parts[0] === 'watch') return youtubeLink(url.searchParams.get('v') ?? '')
    if (parts[0] === 'shorts' || parts[0] === 'live') return youtubeLink(parts[1] ?? '')
    if (parts[0] === 'playlist') return { problem: `That's a YouTube playlist. ${ONE_SONG}` }
    return { problem: "That YouTube link doesn't point to a video." }
  }
  return { problem: 'b2b can add songs from Spotify, SoundCloud and YouTube links only.' }
}

function youtubeLink(id: string): SongLink | { problem: string } {
  if (YOUTUBE_ID.test(id)) return { source: 'youtube', videoId: id }
  return { problem: "That YouTube link doesn't point to a video." }
}

/** The page a YouTube video is saved under, so each video is held once however it was linked. */
export function youtubeUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`
}

function spotifyLink(kind: string, id: string): SongLink | { problem: string } {
  if (kind === 'track' && SPOTIFY_ID.test(id)) return { source: 'spotify', trackId: id }
  if (['album', 'playlist', 'artist', 'episode', 'show'].includes(kind)) {
    return { problem: `That's a Spotify ${kind} link. ${ONE_SONG}` }
  }
  return { problem: "That Spotify link doesn't point to a song." }
}

interface OEmbed {
  title: string // on SoundCloud, "Song by Artist"
  author_name: string
  thumbnail_url?: string
}

/** Fetches a service's oEmbed description of a page. Throws an Error with a message for the user. */
async function fetchOEmbed(
  service: string,
  endpoint: string,
  url: string,
  fetchJson: typeof fetch,
): Promise<OEmbed> {
  let response: Response
  try {
    response = await fetchJson(`${endpoint}?format=json&url=${encodeURIComponent(url)}`)
  } catch {
    throw new Error(`Couldn't reach ${service}. Check the internet connection and try again.`)
  }
  if ([400, 401, 403, 404].includes(response.status)) {
    throw new Error(`${service} couldn't find that song. It may be private or removed.`)
  }
  if (!response.ok) throw new Error(`${service} had a problem (${response.status}). Try again.`)
  return response.json()
}

/** Looks up a SoundCloud song. Throws an Error with a message for the user if it can't. */
export async function fetchSoundCloudSong(
  url: string,
  now = new Date(),
  fetchJson = fetch,
): Promise<Song> {
  const song = await fetchOEmbed('SoundCloud', 'https://soundcloud.com/oembed', url, fetchJson)
  const byArtist = ` by ${song.author_name}`
  return {
    url,
    source: 'soundcloud',
    name: song.title.endsWith(byArtist) ? song.title.slice(0, -byArtist.length) : song.title,
    artists: song.author_name,
    imageUrl: song.thumbnail_url,
    addedAt: now.toISOString(),
  }
}

/** Looks up a YouTube video. Throws an Error with a message for the user if it can't. */
export async function fetchYouTubeSong(
  videoId: string,
  now = new Date(),
  fetchJson = fetch,
): Promise<Song> {
  const url = youtubeUrl(videoId)
  const video = await fetchOEmbed('YouTube', 'https://www.youtube.com/oembed', url, fetchJson)
  return {
    url,
    source: 'youtube',
    name: video.title,
    artists: video.author_name,
    imageUrl: video.thumbnail_url,
    addedAt: now.toISOString(),
  }
}
