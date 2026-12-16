/**
 * GET /api/news: the latest stories from every DJ news site, mixed into one
 * list. Runs as a Vercel function on the hosted site and inside the dev server
 * locally (see vite.config.ts), because the sites don't let web pages on other
 * addresses read their feeds directly.
 */

import {
  mixSources,
  NEWS_SOURCES,
  type NewsResponse,
  type NewsSource,
  parseFeed,
} from '../src/news/news.ts'

const FEED_TIMEOUT_MS = 5000 // DJ Mag sometimes doesn't answer Vercel's servers at all
const CACHE_SECONDS = 15 * 60 // Vercel keeps a copy this long, so the sites see few requests
const CACHE_SECONDS_WITH_GAPS = 60 // a list missing a site is kept only briefly, so the gap fills in

async function readSource(source: NewsSource) {
  const response = await fetch(source.feedUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (b2b DJ news reader)',
      Accept: 'application/rss+xml, application/xml',
    },
    signal: AbortSignal.timeout(FEED_TIMEOUT_MS),
  })
  if (!response.ok) throw new Error(`${source.name} answered ${response.status}`)
  return parseFeed(await response.text(), source.name)
}

export async function GET(): Promise<Response> {
  const results = await Promise.allSettled(NEWS_SOURCES.map(readSource))
  const body: NewsResponse = {
    items: mixSources(results.map((result) => (result.status === 'fulfilled' ? result.value : []))),
    unreachable: NEWS_SOURCES.filter((_, index) => results[index].status === 'rejected').map(
      (source) => source.name,
    ),
  }
  return Response.json(body, {
    headers: {
      'Cache-Control':
        body.unreachable.length > 0
          ? `s-maxage=${CACHE_SECONDS_WITH_GAPS}`
          : `s-maxage=${CACHE_SECONDS}, stale-while-revalidate=3600`,
    },
  })
}
