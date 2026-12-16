/**
 * How each service's official player is embedded to play a song inside b2b.
 *
 * Spotify plays whole songs for anyone signed in to Spotify in this browser,
 * and 30-second previews otherwise. SoundCloud and YouTube play whole songs.
 */

import type { Song } from '../playlists/playlists'
import { parseSongLink } from '../playlists/songLinks'

export type Embed =
  | { kind: 'spotify'; uri: string } // played through Spotify's iFrame API, so it can start on a click
  | { kind: 'soundcloud'; src: string }
  | { kind: 'youtube'; videoId: string }

/** The player for a song, or null if its saved link can't be read. */
export function embedFor(song: Song): Embed | null {
  const link = parseSongLink(song.url)
  if ('problem' in link) return null
  switch (link.source) {
    case 'spotify':
      return { kind: 'spotify', uri: `spotify:track:${link.trackId}` }
    case 'soundcloud': {
      const options = new URLSearchParams({
        url: link.url,
        auto_play: 'true',
        visual: 'false',
        hide_related: 'true',
        show_comments: 'false',
        show_reposts: 'false',
        show_teaser: 'false',
      })
      return { kind: 'soundcloud', src: `https://w.soundcloud.com/player/?${options}` }
    }
    case 'youtube':
      return { kind: 'youtube', videoId: link.videoId }
  }
}
