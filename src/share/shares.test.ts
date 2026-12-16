import { describe, expect, it } from 'vitest'
import { initialBoard } from '../board/flx4'
import type { KeptTake } from '../board/takes'
import { newPlaylist, type Playlist, type Song } from '../playlists/playlists'
import { isShareId, shareLink, sharedPlaylist, toSharedTransition } from './shares'

const song = (name: string): Song => ({
  url: `https://open.spotify.com/track/${name}`,
  source: 'spotify',
  name,
  artists: 'Someone',
  addedAt: '2026-12-07T00:00:00.000Z',
})
const [opus, strobe, losingIt] = [song('opus'), song('strobe'), song('losing-it')]
const take: KeptTake = {
  id: 'take-1',
  name: 'Opus into Strobe',
  createdAt: '2026-12-07T00:00:00.000Z',
  startBoard: initialBoard(),
  durationMs: 2000,
  moves: [[100, 0xb6, 0x1f, 40]],
  sound: { id: 'sound-in-the-sharers-browser', offsetMs: -40 },
}
const playlist: Playlist = {
  ...newPlaylist('Friday set'),
  songs: [opus, strobe, losingIt],
  transitions: [
    { fromUrl: opus.url, toUrl: strobe.url, takeId: 'take-1' },
    { fromUrl: strobe.url, toUrl: losingIt.url, takeId: 'another-take' },
  ],
}
const soundUrl = (path: string) => `https://example.supabase.co/storage/${path}`

/** A database row for the transition from Opus into Strobe, with any field changed. */
function row(change: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: '0f8fad5b-d9cb-469f-a165-70867728950e',
    shared_by: 'DJ Alex',
    created_at: '2026-12-07T01:00:00.000Z',
    playlist: sharedPlaylist(playlist, opus, strobe, take.id),
    take,
    from_url: opus.url,
    to_url: strobe.url,
    sound_path: 'owner/share.webm',
    ...change,
  }
}

describe('sharing a transition', () => {
  it('keeps only the shared transition in the playlist copy', () => {
    expect(sharedPlaylist(playlist, opus, strobe, take.id).transitions).toEqual([
      { fromUrl: opus.url, toUrl: strobe.url, takeId: 'take-1' },
    ])
  })

  it('makes a link to the share on b2b', () => {
    expect(shareLink('https://b2b-tau-lac.vercel.app', 'abc')).toBe(
      'https://b2b-tau-lac.vercel.app/shared/abc',
    )
    expect(isShareId('0f8fad5b-d9cb-469f-a165-70867728950e')).toBe(true)
    expect(isShareId('../home')).toBe(false)
  })
})

describe('opening a shared transition', () => {
  it('finds the transition and plays the sound from the share', () => {
    const share = toSharedTransition(row(), soundUrl)
    expect(share?.fromIndex).toBe(0)
    expect(share?.sharedBy).toBe('DJ Alex')
    expect(share?.take.sound).toEqual({
      id: 'sound-in-the-sharers-browser',
      offsetMs: -40,
      url: 'https://example.supabase.co/storage/owner/share.webm',
    })
  })

  it('plays only the moves when the share has no sound', () => {
    expect(toSharedTransition(row({ sound_path: null }), soundUrl)?.take.sound).toBeUndefined()
  })

  it("refuses a share whose two songs aren't next to each other", () => {
    expect(toSharedTransition(row({ to_url: losingIt.url }), soundUrl)).toBeNull()
  })

  it('refuses a share that is damaged', () => {
    expect(toSharedTransition(row({ take: { name: 'no moves' } }), soundUrl)).toBeNull()
    expect(toSharedTransition(row({ playlist: 'not a playlist' }), soundUrl)).toBeNull()
  })

  it('drops a song whose link would run code when opened', () => {
    const sneaky = { ...song('sneaky'), url: 'javascript:alert(1)' }
    const tampered = { ...row().playlist!, songs: [opus, strobe, sneaky] } as Playlist
    expect(toSharedTransition(row({ playlist: tampered }), soundUrl)?.playlist.songs).toEqual([
      opus,
      strobe,
    ])
  })
})
