/**
 * GET /api/preview-audio?title=…&artists=…: the song's 30-second preview from
 * Deezer, as MP3 bytes, so b2b can measure its tempo and key in the browser.
 * Deezer's previews can't be read by web pages directly, so this passes one on.
 */

import {
  firstArtist,
  pickPreview,
  type PreviewCandidate,
  searchCandidates,
} from '../src/music/previewMatch.ts'
import { plainTitle } from '../src/music/titles.ts'

const TIMEOUT_MS = 8000
const MAX_TEXT = 200
const PREVIEW_HOST = /(^|\.)dzcdn\.net$/

function textParam(url: URL, name: string): string | null {
  const value = url.searchParams.get(name)?.trim() ?? ''
  return value.length > 0 && value.length <= MAX_TEXT ? value : null
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url)
  const title = textParam(url, 'title')
  const artists = textParam(url, 'artists')
  if (!title || !artists) return new Response('Needs a title and artists.', { status: 400 })

  try {
    let preview: string | null = null
    for (const candidate of searchCandidates({ title, artists })) {
      const search = new URL('https://api.deezer.com/search')
      // Searching with extras like "(Official Video)" finds nothing, so they're left out.
      search.searchParams.set(
        'q',
        `${firstArtist(candidate.artists)} ${plainTitle(candidate.title)}`,
      )
      search.searchParams.set('limit', '10')
      const found = await fetch(search, { signal: AbortSignal.timeout(TIMEOUT_MS) })
      const body: { data?: PreviewCandidate[] } = await found.json()
      preview = pickPreview(body.data ?? [], candidate.title, candidate.artists)
      if (preview) break
    }
    if (!preview || !PREVIEW_HOST.test(new URL(preview).hostname)) {
      return new Response('No preview for this song.', {
        status: 404,
        headers: { 'Cache-Control': 's-maxage=86400' },
      })
    }
    const audio = await fetch(preview, { signal: AbortSignal.timeout(TIMEOUT_MS) })
    if (!audio.ok) return new Response('The preview could not be fetched.', { status: 502 })
    return new Response(await audio.arrayBuffer(), {
      headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 's-maxage=86400' },
    })
  } catch {
    return new Response('Deezer could not be reached.', { status: 502 })
  }
}
