/**
 * GET /api/news-picture?url=…: sends the browser on to a news article's share
 * picture, for stories whose feed has none. Only reads pages on the sites in
 * PICTURE_SITES, so it can't be used to fetch anything else.
 */

import { findSharePicture, PICTURE_SITES } from '../src/news/news.ts'

const PAGE_TIMEOUT_MS = 6000
const CACHE_SECONDS = 24 * 60 * 60 // an article's picture rarely changes

function articleAddress(raw: string | null): URL | undefined {
  if (!raw) return undefined
  try {
    const url = new URL(raw)
    const site = url.hostname.replace(/^www\./, '')
    return url.protocol === 'https:' && PICTURE_SITES.includes(site) ? url : undefined
  } catch {
    return undefined
  }
}

export async function GET(request: Request): Promise<Response> {
  const article = articleAddress(new URL(request.url).searchParams.get('url'))
  if (!article) return new Response('Not a news article b2b reads.', { status: 400 })
  try {
    const page = await fetch(article, {
      headers: { 'User-Agent': 'Mozilla/5.0 (b2b DJ news reader)' },
      signal: AbortSignal.timeout(PAGE_TIMEOUT_MS),
    })
    const picture = page.ok ? findSharePicture(await page.text()) : undefined
    if (!picture) return new Response('This article has no picture.', { status: 404 })
    return new Response(null, {
      status: 302,
      headers: { Location: picture, 'Cache-Control': `s-maxage=${CACHE_SECONDS}` },
    })
  } catch {
    return new Response("Couldn't reach the article.", { status: 502 })
  }
}
