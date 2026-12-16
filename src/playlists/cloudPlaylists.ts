/**
 * b2b playlists saved to the signed-in user's account (Supabase), so they follow the user to
 * every browser they sign in on. This browser's copy stays the one the app works from.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { parsePlaylist, type Playlist } from './playlists'

/** A row of the playlists table (supabase/playlists.sql). */
export interface CloudRow {
  id: string
  data: unknown
  updated_at: string
  deleted: boolean
}

export class CloudPlaylistsError extends Error {}

/** When the playlist last changed: its last edit, or when it was made. */
export function editedAt(playlist: Playlist): string {
  return playlist.updatedAt ?? playlist.createdAt
}

const time = (iso: string) => new Date(iso).getTime() || 0

/**
 * This browser's playlists and the account's, put together: for a playlist in both, the one
 * edited last wins, and a deletion counts as an edit. `upload` lists what the account lacks.
 */
export function mergePlaylists(
  local: Playlist[],
  rows: CloudRow[],
): { playlists: Playlist[]; upload: Playlist[] } {
  const cloud = new Map(rows.map((row) => [row.id, row]))
  const merged = new Map<string, Playlist>()
  const upload: Playlist[] = []

  for (const playlist of local) {
    const row = cloud.get(playlist.id)
    if (row && time(row.updated_at) >= time(editedAt(playlist))) continue // the account's is newer
    merged.set(playlist.id, playlist)
    upload.push(playlist)
  }
  for (const row of rows) {
    if (row.deleted || merged.has(row.id)) continue
    const playlist = parsePlaylist(row.data)
    if (playlist && playlist.id === row.id)
      merged.set(row.id, { ...playlist, updatedAt: row.updated_at })
  }
  const playlists = [...merged.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return { playlists, upload }
}

export async function fetchCloudPlaylists(client: SupabaseClient): Promise<CloudRow[]> {
  const { data, error } = await client.from('playlists').select('id, data, updated_at, deleted')
  if (error) throw new CloudPlaylistsError("Your account's playlists couldn't be loaded.")
  return data as CloudRow[]
}

/** Saves these playlists to the account, and marks the deleted ones as deleted. */
export async function saveCloudPlaylists(
  client: SupabaseClient,
  owner: string,
  changed: Playlist[],
  deletedIds: string[] = [],
  now = new Date(),
) {
  const rows = [
    ...changed.map((playlist) => ({
      owner,
      id: playlist.id,
      data: playlist,
      updated_at: editedAt(playlist),
      deleted: false,
    })),
    ...deletedIds.map((id) => ({
      owner,
      id,
      data: null,
      updated_at: now.toISOString(),
      deleted: true,
    })),
  ]
  if (rows.length === 0) return
  const { error } = await client.from('playlists').upsert(rows, { onConflict: 'owner,id' })
  if (error) throw new CloudPlaylistsError("Your playlists couldn't be saved to your account.")
}
