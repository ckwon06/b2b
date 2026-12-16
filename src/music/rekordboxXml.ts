/**
 * Reading a rekordbox collection exported with File → Export Collection in xml
 * format: each track's tempo, key and cue points, and the playlists.
 *
 * rekordbox has no live connection for other apps, so this is a snapshot; the
 * FLX4's MIDI messages are what b2b sees live. Where each file sits on the
 * computer is never kept, since it shows the user's folders.
 */

import { type MusicalKey, parseKey } from './keys'

export interface HotCue {
  letter: string // A to H, as on the FLX4's pads
  name: string
  atMs: number
}

export interface RekordboxTrack {
  id: string
  name: string
  artist: string
  bpm?: number
  key?: MusicalKey
  durationMs?: number
  hotCues: HotCue[] // in pad order
  memoryCues: number
}

export interface RekordboxPlaylist {
  name: string
  folder: string // the folder it sits in, or '' at the top
  trackIds: string[] // in the playlist's order
}

export interface RekordboxCollection {
  tracks: RekordboxTrack[]
  playlists: RekordboxPlaylist[]
}

export class RekordboxXmlError extends Error {}

const NOT_AN_EXPORT =
  "That file isn't a rekordbox collection. In rekordbox, choose File → Export Collection in xml format, then pick the file it saves."

// rekordbox writes plain, machine-made XML: tags with double-quoted attributes.
const TAG = /<(\/?)([A-Z_]+)((?:\s+[A-Za-z_]+="[^"]*")*)\s*(\/?)>/g
const ATTRIBUTE = /([A-Za-z_]+)="([^"]*)"/g
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

function decode(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (entity, name: string) => {
    if (name.startsWith('#x') || name.startsWith('#X')) {
      return String.fromCodePoint(parseInt(name.slice(2), 16))
    }
    if (name.startsWith('#')) return String.fromCodePoint(Number(name.slice(1)))
    return ENTITIES[name] ?? entity
  })
}

function attributesOf(text: string): Record<string, string> {
  const attributes: Record<string, string> = {}
  for (const [, name, value] of text.matchAll(ATTRIBUTE)) attributes[name] = decode(value)
  return attributes
}

/** A key written either way rekordbox can show it: "Am" or Camelot's "8A". */
function readKey(raw: string): MusicalKey | undefined {
  const wheel = raw.trim().match(/^(\d{1,2})([AB])$/i)
  if (wheel) {
    const number = Number(wheel[1])
    if (number < 1 || number > 12) return undefined
    // Inverse of camelot() in keys.ts: 7 undoes a fifth, since 7 × 7 = 49 = 1 (mod 12).
    const major = (((7 * (number - 8)) % 12) + 12) % 12
    return wheel[2].toUpperCase() === 'A'
      ? { pitch: (major + 9) % 12, mode: 'minor' }
      : { pitch: major, mode: 'major' }
  }
  return parseKey(raw) ?? undefined
}

function positive(raw: string | undefined): number | undefined {
  const value = Number(raw)
  return Number.isFinite(value) && value > 0 ? value : undefined
}

/** The collection in a rekordbox XML export. Throws RekordboxXmlError if it isn't one. */
export function parseRekordboxXml(xml: string): RekordboxCollection {
  if (!/<DJ_PLAYLISTS[\s>]/.test(xml)) throw new RekordboxXmlError(NOT_AN_EXPORT)

  const tracks: RekordboxTrack[] = []
  const playlists: RekordboxPlaylist[] = []
  const nodes: { name: string; playlist?: RekordboxPlaylist }[] = [] // open playlist folders
  let section: 'COLLECTION' | 'PLAYLISTS' | null = null
  let track: RekordboxTrack | null = null

  for (const [, closing, tag, attributeText, selfClosing] of xml.matchAll(TAG)) {
    if (tag === 'COLLECTION' || tag === 'PLAYLISTS') {
      section = closing ? null : tag
      continue
    }
    if (closing) {
      if (tag === 'TRACK') track = null
      if (tag === 'NODE') nodes.pop()
      continue
    }
    const attributes = attributesOf(attributeText)

    if (section === 'COLLECTION' && tag === 'TRACK') {
      const duration = positive(attributes.TotalTime)
      const bpm = positive(attributes.AverageBpm)
      const key = attributes.Tonality ? readKey(attributes.Tonality) : undefined
      const added: RekordboxTrack = {
        id: attributes.TrackID ?? '',
        name: attributes.Name ?? '',
        artist: attributes.Artist ?? '',
        ...(bpm && { bpm: Math.round(bpm * 100) / 100 }),
        ...(key && { key }),
        ...(duration && { durationMs: Math.round(duration * 1000) }),
        hotCues: [],
        memoryCues: 0,
      }
      tracks.push(added)
      track = selfClosing ? null : added
    } else if (section === 'COLLECTION' && tag === 'POSITION_MARK' && track) {
      const pad = Number(attributes.Num)
      if (pad >= 0 && pad < 8) {
        track.hotCues.push({
          letter: String.fromCharCode(65 + pad),
          name: attributes.Name ?? '',
          atMs: Math.round(Number(attributes.Start) * 1000),
        })
        track.hotCues.sort((a, b) => a.letter.localeCompare(b.letter))
      } else {
        track.memoryCues += 1
      }
    } else if (section === 'PLAYLISTS' && tag === 'NODE') {
      const isPlaylist = attributes.Type === '1'
      const folder = nodes.filter((node) => !node.playlist).at(-1)?.name ?? ''
      const playlist = isPlaylist
        ? { name: attributes.Name ?? '', folder: folder === 'ROOT' ? '' : folder, trackIds: [] }
        : undefined
      if (playlist) playlists.push(playlist)
      if (!selfClosing) nodes.push({ name: attributes.Name ?? '', playlist })
    } else if (section === 'PLAYLISTS' && tag === 'TRACK') {
      const playlist = nodes.at(-1)?.playlist
      if (playlist && attributes.Key) playlist.trackIds.push(attributes.Key)
    }
  }
  return { tracks, playlists }
}
