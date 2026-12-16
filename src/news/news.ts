/**
 * DJ news for the Discover page, read from the news feeds (RSS) the sites
 * publish for apps like this one. Shared by the server, which fetches the
 * feeds, and the page, which shows them.
 */

export interface NewsSource {
  name: string
  feedUrl: string
}

/** Sites whose feeds were checked to load on 2026-11-16. EDM.com and Resident Advisor block feed readers. */
export const NEWS_SOURCES: NewsSource[] = [
  { name: 'Mixmag', feedUrl: 'https://mixmag.net/rss.xml' },
  { name: 'DJ Mag', feedUrl: 'https://djmag.com/rss.xml' },
  { name: 'Dancing Astronaut', feedUrl: 'https://dancingastronaut.com/feed/' },
  { name: 'We Rave You', feedUrl: 'https://weraveyou.com/feed/' },
]

/** Sites whose article pages b2b may read for a share picture (DJ Mag's turn page readers away). */
export const PICTURE_SITES = ['dancingastronaut.com', 'weraveyou.com', 'mixmag.net']

export interface NewsItem {
  title: string
  link: string
  source: string
  summary: string
  publishedAt?: string // ISO time, when the feed gives one
  imageUrl?: string
}

/** What the server's /api/news sends the page. */
export interface NewsResponse {
  items: NewsItem[]
  unreachable: string[] // names of sources that couldn't be read this time
}

export class NewsFeedError extends Error {}

const SUMMARY_LENGTH = 220
const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  hellip: '…',
  rsquo: '’',
  lsquo: '‘',
  rdquo: '”',
  ldquo: '“',
  ndash: '–',
  mdash: '—',
}
// Lines the sites add to every story, which say nothing about it.
const BOILERPLATE = /^(continue reading|read more|the post .* appeared first on)/i

function decode(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (entity, name: string) => {
    if (/^#x/i.test(name)) return String.fromCodePoint(parseInt(name.slice(2), 16))
    if (name.startsWith('#')) return String.fromCodePoint(Number(name.slice(1)))
    return ENTITIES[name.toLowerCase()] ?? entity
  })
}

/** The contents of the first <tag> in some XML, as written (CDATA unwrapped, entities kept). */
function tagContents(xml: string, tag: string): string | undefined {
  const match = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`))
  if (!match) return undefined
  const cdata = match[1].match(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/)
  return cdata ? cdata[1] : match[1]
}

/** The description's HTML, whether the feed wrapped it in CDATA or wrote it out with entities. */
function descriptionHtml(item: string): string {
  const raw = tagContents(item, 'description') ?? ''
  return raw.includes('<') ? raw : decode(raw)
}

function plainText(html: string): string {
  const paragraphs = html
    .split(/<\/p>|<br\s*\/?>/i)
    .map((part) =>
      decode(part.replace(/<[^>]*>/g, ' '))
        .replace(/\s+/g, ' ')
        .replace(/\s*(…|\.\.\.)?\s*Continued$/, '…')
        .trim(),
    )
    .filter((part) => part && !BOILERPLATE.test(part))
  const text = paragraphs.join(' ')
  return text.length > SUMMARY_LENGTH ? `${text.slice(0, SUMMARY_LENGTH - 1).trimEnd()}…` : text
}

function webAddress(raw: string | undefined): string | undefined {
  if (!raw) return undefined
  try {
    const url = new URL(decode(raw.trim()))
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : undefined
  } catch {
    return undefined
  }
}

function isoDate(raw: string | undefined): string | undefined {
  const time = raw?.trim() ? Date.parse(raw) : NaN
  return Number.isNaN(time) ? undefined : new Date(time).toISOString()
}

/** The stories in one site's RSS feed, newest first as the site lists them. */
export function parseFeed(xml: string, source: string): NewsItem[] {
  if (!/<rss[\s>]/.test(xml) || !/<channel[\s>]/.test(xml)) {
    throw new NewsFeedError(`${source} sent something that isn't a news feed.`)
  }
  const items: NewsItem[] = []
  for (const [, item] of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/g)) {
    const link = webAddress(tagContents(item, 'link'))
    const title = decode(tagContents(item, 'title') ?? '').trim()
    if (!link || !title) continue
    const html = descriptionHtml(item)
    const imageUrl = webAddress(html.match(/<img[^>]+src="([^"]+)"/i)?.[1])
    const publishedAt = isoDate(tagContents(item, 'pubDate'))
    items.push({
      title,
      link,
      source,
      summary: plainText(html),
      ...(publishedAt && { publishedAt }),
      ...(imageUrl?.startsWith('https:') && { imageUrl }),
    })
  }
  return items
}

/**
 * One list from several feeds: the newest story from each source in turn. Not
 * sorted by date, because Mixmag's feed leaves its dates blank.
 */
export function mixSources(lists: NewsItem[][]): NewsItem[] {
  const mixed: NewsItem[] = []
  const seen = new Set<string>()
  const longest = Math.max(0, ...lists.map((list) => list.length))
  for (let index = 0; index < longest; index++) {
    for (const list of lists) {
      const item = list[index]
      if (item && !seen.has(item.link)) {
        seen.add(item.link)
        mixed.push(item)
      }
    }
  }
  return mixed
}

const MINUTE = 60_000
const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })

/** "25 min ago", "3 h ago", "2 days ago", or the date for anything older than a week. */
export function timeAgo(iso: string, now = Date.now()): string {
  const time = Date.parse(iso)
  const minutes = Math.floor((now - time) / MINUTE)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`
  return shortDate.format(time)
}

/** The picture to show for a story: the feed's own, or the article's share picture looked up by b2b's server. */
export function pictureFor(story: NewsItem): string | undefined {
  if (story.imageUrl) return story.imageUrl
  return PICTURE_SITES.includes(new URL(story.link).hostname.replace(/^www\./, ''))
    ? `/api/news-picture?url=${encodeURIComponent(story.link)}`
    : undefined
}

/** The picture a page offers for link previews (its og:image), if it is a web address. */
export function findSharePicture(html: string): string | undefined {
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    if (!/property=["']og:image["']/i.test(tag)) continue
    const url = webAddress(tag.match(/content=["']([^"']+)["']/i)?.[1])
    return url?.startsWith('https:') ? url : undefined
  }
  return undefined
}
