/**
 * "What's the ID?": new tunes picked from what the user plays. b2b counts the
 * artists in their playlists and Spotify listening, finds similar artists on
 * Deezer (Spotify no longer offers this to new apps), and keeps those artists'
 * recent releases, closest and newest first. Shared by the server, which asks
 * Deezer, and the page.
 */

export interface Seed {
  name: string
  weight: number
}

/** Used until b2b knows what the user plays: DJs I named (2026-11-16). */
export const STARTER_SEEDS: Seed[] = [
  { name: 'Prospa', weight: 1 },
  { name: 'Kettama', weight: 1 },
  { name: 'John Summit', weight: 1 },
]

const MAX_SEEDS = 8
const WEIGHTS = { playlistSongs: 3, top: 2, recent: 1, liked: 1, spotifyPlaylists: 1 }

interface HasArtists {
  artists: string
}
export type Library = Partial<Record<keyof typeof WEIGHTS, HasArtists[]>>

/** The artists the user plays most, weighted by where b2b saw them. */
export function tasteFromLibrary(library: Library): Seed[] {
  const byKey = new Map<string, Seed>()
  for (const [source, weight] of Object.entries(WEIGHTS)) {
    for (const song of library[source as keyof Library] ?? []) {
      for (const name of song.artists.split(/,\s*/)) {
        const key = name.trim().toLowerCase()
        if (!key) continue
        const seed = byKey.get(key) ?? { name: name.trim(), weight: 0 }
        seed.weight += weight
        byKey.set(key, seed)
      }
    }
  }
  const seeds = [...byKey.values()].sort((a, b) => b.weight - a.weight).slice(0, MAX_SEEDS)
  return seeds.length > 0 ? seeds : STARTER_SEEDS
}

export interface CandidateArtist {
  id: number
  name: string
  score: number
  because: string // the seed artist that counted most toward this one
  isSeed: boolean
}

export interface SeedMatch {
  seed: Seed
  id: number // the seed artist's id on Deezer
  related: { id: number; name: string }[] // Deezer's similar artists, closest first
}

const SEED_SHARE = 0.8 // a seed's own new releases count a little less than a close match

/** Every artist worth checking for new releases, closest to the user's taste first. */
export function scoreArtists(matches: SeedMatch[]): CandidateArtist[] {
  const byId = new Map<number, CandidateArtist & { reasons: Map<string, number> }>()
  const credit = (id: number, name: string, seed: Seed, points: number, isSeed: boolean) => {
    const artist = byId.get(id) ?? { id, name, score: 0, because: '', isSeed, reasons: new Map() }
    artist.score += points
    artist.isSeed ||= isSeed
    artist.reasons.set(seed.name, (artist.reasons.get(seed.name) ?? 0) + points)
    byId.set(id, artist)
  }
  for (const { seed, id, related } of matches) {
    credit(id, seed.name, seed, seed.weight * SEED_SHARE, true)
    related.forEach((artist, rank) => {
      const closeness = Math.max(0.5, 1 - 0.05 * rank)
      credit(artist.id, artist.name, seed, seed.weight * closeness, false)
    })
  }
  return [...byId.values()]
    .map(({ reasons, ...artist }) => ({
      ...artist,
      because: [...reasons.entries()].sort((a, b) => b[1] - a[1])[0][0],
    }))
    .sort((a, b) => b.score - a.score)
}

export interface Release {
  id: string
  title: string
  album: string
  releaseDate: string // YYYY-MM-DD
  rank: number // Deezer's popularity, 0 to about 1,000,000
  coverUrl: string
  deezerUrl: string
  previewUrl?: string // 30 seconds of the song
  isrc?: string // the recording's code, the same on every service
}

export interface Tune extends Omit<Release, 'rank'> {
  artist: string
  because: string // "Because you play Prospa" or "New from Prospa"
}

const NEW_FOR_DAYS = 120
const PER_ARTIST = 2
const DAY = 86_400_000

function comparable(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

/** Recent releases from the candidate artists, best first: close to the user's taste, new, popular. */
export function pickTunes(
  artists: CandidateArtist[],
  releasesByArtist: Map<number, Release[]>,
  now = Date.now(),
): Tune[] {
  const scored: { tune: Tune; value: number }[] = []
  for (const artist of artists) {
    const recent = (releasesByArtist.get(artist.id) ?? [])
      .map((release) => ({ release, ageDays: (now - Date.parse(release.releaseDate)) / DAY }))
      .filter(({ ageDays }) => ageDays >= -1 && ageDays <= NEW_FOR_DAYS)
      .sort((a, b) => a.ageDays - b.ageDays)
      .slice(0, PER_ARTIST)
    for (const { release, ageDays } of recent) {
      const { rank, ...rest } = release
      const freshness = 1 - (0.5 * Math.max(0, ageDays)) / NEW_FOR_DAYS
      const popularity = 0.8 + (0.2 * Math.min(rank, 1_000_000)) / 1_000_000
      scored.push({
        tune: {
          ...rest,
          artist: artist.name,
          because: artist.isSeed ? `New from ${artist.name}` : `Because you play ${artist.because}`,
        },
        value: artist.score * freshness * popularity,
      })
    }
  }
  const seen = new Set<string>()
  return scored
    .sort((a, b) => b.value - a.value)
    .map(({ tune }) => tune)
    .filter((tune) => {
      const key = `${comparable(tune.title)}|${comparable(tune.artist)}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
}

/** The tunes minus songs the user already has, matched by title and artist. */
export function withoutKnown(tunes: Tune[], known: { name: string; artists: string }[]): Tune[] {
  const knownKeys = new Set(
    known.flatMap((song) =>
      song.artists.split(/,\s*/).map((artist) => `${comparable(song.name)}|${comparable(artist)}`),
    ),
  )
  return tunes.filter(
    (tune) => !knownKeys.has(`${comparable(tune.title)}|${comparable(tune.artist)}`),
  )
}

/** Items in groups of `size`, for columns of tunes. */
export function pagesOf<T>(items: T[], size: number): T[][] {
  const pages: T[][] = []
  for (let start = 0; start < items.length; start += size)
    pages.push(items.slice(start, start + size))
  return pages
}
