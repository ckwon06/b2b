/**
 * Shared transitions: a link to one transition in a playlist, like sharing a song on Spotify.
 * The share keeps a copy of the playlist and the take as they were, in Supabase (see
 * supabase/shared-transitions.sql), and the take's sound in Supabase Storage.
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import { type KeptTake, parseKeptTake } from '../board/takes'
import { parsePlaylist, type Playlist, type Song, transitionAfter } from '../playlists/playlists'

const SOUND_BUCKET = 'take-sounds'
const SHARE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

export class ShareError extends Error {}

/** One shared transition, as the person opening its link sees it. */
export interface SharedTransition {
  id: string
  sharedBy: string | null
  createdAt: string
  playlist: Playlist
  take: KeptTake
  fromIndex: number // where the transition is in the playlist: after this song
}

/** The address of a share's page. */
export function shareLink(origin: string, id: string): string {
  return `${origin}/shared/${id}`
}

export function isShareId(id: string | undefined): id is string {
  return id !== undefined && SHARE_ID.test(id)
}

/**
 * The playlist as the share keeps it: its songs and only this one transition. The cover
 * stays, but tempo and key stay too, so the friend sees what the DJ saw.
 */
export function sharedPlaylist(playlist: Playlist, from: Song, to: Song, takeId: string): Playlist {
  return { ...playlist, transitions: [{ fromUrl: from.url, toUrl: to.url, takeId }] }
}

/** The file type to upload a sound as; Storage accepts only the plain type. */
function soundFile(sound: Blob): { contentType: string; extension: string } {
  const contentType = sound.type.split(';')[0] || 'audio/webm'
  return { contentType, extension: contentType === 'audio/mp4' ? 'm4a' : 'webm' }
}

/** Uploads the share and returns its id. Throws ShareError with a message to show. */
export async function shareTransition(
  supabase: SupabaseClient,
  share: {
    ownerId: string
    sharedBy: string | null
    playlist: Playlist
    take: KeptTake
    from: Song
    to: Song
    sound: Blob | null // the take's sound from this browser, if it has one
  },
): Promise<string> {
  const id = crypto.randomUUID()
  let soundPath: string | null = null
  if (share.sound) {
    const { contentType, extension } = soundFile(share.sound)
    soundPath = `${share.ownerId}/${id}.${extension}`
    const { error } = await supabase.storage
      .from(SOUND_BUCKET)
      .upload(soundPath, share.sound, { contentType })
    if (error) {
      throw new ShareError(
        error.message.includes('exceeded')
          ? "The take's sound is over 20 MB, too long to share. Share a shorter take."
          : "The take's sound couldn't be uploaded. Check your connection and try again.",
      )
    }
  }
  const { error } = await supabase.from('shared_transitions').insert({
    id,
    shared_by: share.sharedBy,
    playlist: sharedPlaylist(share.playlist, share.from, share.to, share.take.id),
    take: share.take,
    from_url: share.from.url,
    to_url: share.to.url,
    sound_path: soundPath,
  })
  if (error) {
    throw new ShareError(
      error.code === '42P01' || error.code === 'PGRST205'
        ? "Sharing isn't set up in b2b's database yet."
        : "The transition couldn't be shared. Check your connection and try again.",
    )
  }
  return id
}

/** A row from the database as a share, or null if it isn't a usable one. */
export function toSharedTransition(
  row: Record<string, unknown>,
  soundUrl: (path: string) => string,
): SharedTransition | null {
  const playlist = parsePlaylist(row.playlist)
  const take = parseKeptTake(row.take)
  if (!playlist || !take || typeof row.id !== 'string') return null
  const fromIndex = playlist.songs.findIndex((song) => song.url === row.from_url)
  if (playlist.songs[fromIndex + 1]?.url !== row.to_url) return null
  if (transitionAfter(playlist, fromIndex)?.takeId !== take.id) return null
  const path = typeof row.sound_path === 'string' ? row.sound_path : null
  return {
    id: row.id,
    sharedBy: typeof row.shared_by === 'string' ? row.shared_by : null,
    createdAt: typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
    playlist,
    // The sound comes from the share, never from whatever this browser has under that id.
    take: {
      ...take,
      sound: path && take.sound ? { ...take.sound, url: soundUrl(path) } : undefined,
    },
    fromIndex,
  }
}

/** The share with this id, or null if there is none. Throws ShareError if it can't be read. */
export async function loadSharedTransition(
  supabase: SupabaseClient,
  id: string,
): Promise<SharedTransition | null> {
  const { data, error } = await supabase.rpc('shared_transition', { share_id: id })
  if (error) {
    throw new ShareError(
      error.code === 'PGRST202'
        ? "Sharing isn't set up in b2b's database yet."
        : "This transition couldn't be loaded. Check your connection and try again.",
    )
  }
  const row = Array.isArray(data) ? (data[0] as Record<string, unknown> | undefined) : undefined
  if (!row) return null
  return toSharedTransition(
    row,
    (path) => supabase.storage.from(SOUND_BUCKET).getPublicUrl(path).data.publicUrl,
  )
}
