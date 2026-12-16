import { describe, expect, it } from 'vitest'
import { type CloudRow, mergePlaylists } from './cloudPlaylists'
import type { Playlist } from './playlists'

const playlist = (id: string, name: string, updatedAt?: string): Playlist => ({
  id,
  name,
  createdAt: '2026-12-01T00:00:00.000Z',
  ...(updatedAt && { updatedAt }),
  songs: [],
})
const row = (data: Playlist, updatedAt: string, deleted = false): CloudRow => ({
  id: data.id,
  data: deleted ? null : data,
  updated_at: updatedAt,
  deleted,
})

describe('bringing playlists across browsers', () => {
  it('gives a new browser every playlist on the account', () => {
    const friday = playlist('a', 'Friday set', '2026-12-05T00:00:00.000Z')
    const { playlists, upload } = mergePlaylists([], [row(friday, friday.updatedAt!)])
    expect(playlists.map((each) => each.name)).toEqual(['Friday set'])
    expect(upload).toEqual([])
  })

  it("sends up the playlists the account doesn't have yet", () => {
    const onlyHere = playlist('b', 'House vault')
    expect(mergePlaylists([onlyHere], []).upload).toEqual([onlyHere])
  })

  it('keeps whichever copy was edited last', () => {
    const older = playlist('a', 'Old name', '2026-12-05T00:00:00.000Z')
    const newer = playlist('a', 'New name', '2026-12-06T00:00:00.000Z')
    expect(mergePlaylists([older], [row(newer, newer.updatedAt!)]).playlists[0].name).toBe(
      'New name',
    )
    const result = mergePlaylists([newer], [row(older, older.updatedAt!)])
    expect(result.playlists[0].name).toBe('New name')
    expect(result.upload).toEqual([newer])
  })

  it("doesn't bring back a playlist deleted in another browser", () => {
    const stale = playlist('a', 'Deleted set', '2026-12-05T00:00:00.000Z')
    const result = mergePlaylists([stale], [row(stale, '2026-12-06T00:00:00.000Z', true)])
    expect(result.playlists).toEqual([])
    expect(result.upload).toEqual([])
  })

  it('skips damaged rows instead of failing', () => {
    const damaged: CloudRow = {
      id: 'x',
      data: 'nonsense',
      updated_at: '2026-12-06',
      deleted: false,
    }
    expect(mergePlaylists([], [damaged]).playlists).toEqual([])
  })
})
