/**
 * GET /api/ids?seeds=[["Prospa",6],["Kettama",2]]: new tunes for "What's the
 * ID?", from the artists the user plays. Asks Deezer's public API, which needs
 * no key but doesn't let web pages call it directly.
 */

import {
  type CandidateArtist,
  pickTunes,
  type Release,
  scoreArtists,
  type Seed,
  type SeedMatch,
  STARTER_SEEDS,
} from '../src/ids/ids.ts'

const DEEZER = 'https://api.deezer.com'
const TIMEOUT_MS = 8000
const AT_ONCE = 6 // Deezer allows 50 requests every 5 seconds
const ARTISTS_TO_CHECK = 20
const MAX_TUNES = 30
const CACHE_SECONDS = 6 * 60 * 60

interface DeezerArtist {
  id: number
  name: string
}
interface DeezerAlbum {
  id: number
  title: string
  release_date: string
  cover_medium: string
}
interface DeezerTrack {
  id: number
  title: string
  link: string
  rank: number
  preview?: string
  isrc?: string
}

/** Deezer said to slow down (its "quota exceeded") and kept saying it after a few tries. */
class DeezerBusy extends Error {}
const QUOTA_EXCEEDED = 4
const RETRIES = 3

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** One Deezer answer's list. Deezer reports errors with status 200, so the body is checked. */
async function deezerList<T>(path: string, attempt = 0): Promise<T[]> {
  let body: { data?: T[]; error?: { code?: number } }
  try {
    const response = await fetch(`${DEEZER}${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS) })
    body = await response.json()
  } catch {
    return [] // one missing answer only means fewer suggestions
  }
  if (body.error?.code === QUOTA_EXCEEDED) {
    if (attempt >= RETRIES) throw new DeezerBusy()
    await pause(1000 * (attempt + 1))
    return deezerList(path, attempt + 1)
  }
  return Array.isArray(body.data) ? body.data : []
}

/** Runs `work` on every item, a few at a time. */
async function inBatches<T, R>(items: T[], work: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = []
  for (let start = 0; start < items.length; start += AT_ONCE) {
    results.push(...(await Promise.all(items.slice(start, start + AT_ONCE).map(work))))
  }
  return results
}

async function matchSeed(seed: Seed): Promise<SeedMatch | null> {
  const found = await deezerList<DeezerArtist>(
    `/search/artist?q=${encodeURIComponent(seed.name)}&limit=3`,
  )
  const artist =
    found.find((candidate) => candidate.name.toLowerCase() === seed.name.toLowerCase()) ?? found[0]
  if (!artist) return null
  const related = await deezerList<DeezerArtist>(`/artist/${artist.id}/related?limit=10`)
  return { seed, id: artist.id, related: related.map(({ id, name }) => ({ id, name })) }
}

const NEW_FOR_MS = 120 * 86_400_000

/** An artist's releases from the last four months, each as its most popular track. */
async function recentReleases(artist: CandidateArtist): Promise<[number, Release[]]> {
  const albums = await deezerList<DeezerAlbum>(`/artist/${artist.id}/albums?limit=6`)
  const recent = albums
    .filter((album) => Date.now() - Date.parse(album.release_date) <= NEW_FOR_MS)
    .slice(0, 2)
  const releases = await Promise.all(
    recent.map(async (album): Promise<Release | null> => {
      const tracks = await deezerList<DeezerTrack>(`/album/${album.id}/tracks?limit=10`)
      const best = [...tracks].sort((a, b) => b.rank - a.rank)[0]
      if (!best) return null
      return {
        id: String(best.id),
        title: best.title,
        album: album.title,
        releaseDate: album.release_date,
        rank: best.rank,
        coverUrl: album.cover_medium,
        deezerUrl: best.link,
        ...(best.preview && { previewUrl: best.preview }),
        ...(best.isrc && { isrc: best.isrc }),
      }
    }),
  )
  return [artist.id, releases.filter((release) => release !== null)]
}

function readSeeds(raw: string | null): Seed[] {
  try {
    const parsed: unknown = JSON.parse(raw ?? '')
    if (!Array.isArray(parsed)) return STARTER_SEEDS
    const seeds = parsed
      .filter(
        (entry): entry is [string, number] =>
          Array.isArray(entry) &&
          typeof entry[0] === 'string' &&
          entry[0].trim().length > 0 &&
          entry[0].length <= 100 &&
          Number.isFinite(entry[1]) &&
          entry[1] > 0,
      )
      .slice(0, 8)
      .map(([name, weight]) => ({ name: name.trim(), weight: Math.min(weight, 1000) }))
    return seeds.length > 0 ? seeds : STARTER_SEEDS
  } catch {
    return STARTER_SEEDS
  }
}

// Answers already worked out, so reloading the page doesn't ask Deezer again.
const answers = new Map<string, { at: number; body: unknown }>()

export async function GET(request: Request): Promise<Response> {
  const seeds = readSeeds(new URL(request.url).searchParams.get('seeds'))
  const key = JSON.stringify(seeds)
  const cacheHeader = { 'Cache-Control': `s-maxage=${CACHE_SECONDS}, stale-while-revalidate=86400` }
  const saved = answers.get(key)
  if (saved && Date.now() - saved.at < CACHE_SECONDS * 1000) {
    return Response.json(saved.body, { headers: cacheHeader })
  }
  try {
    const matches = (await inBatches(seeds, matchSeed)).filter((match) => match !== null)
    const candidates = scoreArtists(matches).slice(0, ARTISTS_TO_CHECK)
    const releases = new Map(await inBatches(candidates, recentReleases))
    const tunes = pickTunes(candidates, releases).slice(0, MAX_TUNES)
    const body = { tunes, seeds: matches.map((match) => match.seed.name) }
    answers.set(key, { at: Date.now(), body })
    return Response.json(body, { headers: cacheHeader })
  } catch (error) {
    if (!(error instanceof DeezerBusy)) throw error
    return Response.json(
      { error: 'Deezer is busy. Try again in a minute.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    )
  }
}
