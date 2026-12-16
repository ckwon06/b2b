import { describe, expect, it } from 'vitest'
import {
  findSharePicture,
  mixSources,
  type NewsItem,
  NewsFeedError,
  parseFeed,
  pictureFor,
  timeAgo,
} from './news'

// Shaped like Mixmag's feed: no dates, a picture inside the description.
const MIXMAG = `<?xml version="1.0" encoding="UTF-8" ?>
<rss version="2.0"><channel><title>Mixmag</title>
  <item>
    <title>A radio station is paying its DJ residents</title>
    <link>https://mixmag.net/read/radio-residencies-news</link>
    <pubDate></pubDate>
    <description><![CDATA[<p><img src="https://cdn.example.com/radio.jpg?fit=cover&amp;width=660"></p><p>The station wants to end &quot;unpaid&quot; radio</p><p><a href="https://mixmag.net/read/radio-residencies-news">Continue reading...</a></p>]]></description>
  </item>
  <item>
    <title>Second story</title>
    <link>https://mixmag.net/read/second</link>
    <description><![CDATA[<p>Short</p>]]></description>
  </item>
</channel></rss>`

// Shaped like DJ Mag's: a date, and HTML written out with entities instead of CDATA.
const DJ_MAG = `<?xml version="1.0" encoding="utf-8"?>
<rss xmlns:dc="http://purl.org/dc/elements/1.1/" version="2.0"><channel>
<item>
  <title>Festival 2027 line-up announced</title>
  <link>https://djmag.com/news/festival-2027-line-up</link>
  <description>
    &lt;div class="field"&gt;&lt;p&gt;The festival returns in November&lt;/p&gt;&lt;/div&gt;
  </description>
  <pubDate>Mon, 16 Nov 2026 16:20:08 GMT</pubDate>
</item>
</channel></rss>`

// Shaped like the WordPress feeds (Dancing Astronaut, We Rave You): numeric entities in titles.
const WORDPRESS = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel>
<item>
  <title>XS&#8217;s reopening weekend &#038; more</title>
  <link>https://dancingastronaut.com/2026/11/xs-reopening/</link>
  <pubDate>Tue, 10 Nov 2026 13:45:26 +0000</pubDate>
  <description><![CDATA[<p>Four nights, four headliners.</p> <p>The post <a href="https://dancingastronaut.com/x">XS</a> appeared first on Dancing Astronaut.</p>]]></description>
</item>
<item>
  <title>Sneaky link</title>
  <link>javascript:alert(1)</link>
</item>
</channel></rss>`

describe('reading a DJ news feed', () => {
  it('reads each story with its title, link and source', () => {
    const items = parseFeed(MIXMAG, 'Mixmag')
    expect(items).toHaveLength(2)
    expect(items[0]).toMatchObject({
      title: 'A radio station is paying its DJ residents',
      link: 'https://mixmag.net/read/radio-residencies-news',
      source: 'Mixmag',
    })
  })

  it('turns the description into plain text, without "Continue reading" or "The post … appeared first"', () => {
    expect(parseFeed(MIXMAG, 'Mixmag')[0].summary).toBe('The station wants to end "unpaid" radio')
    expect(parseFeed(DJ_MAG, 'DJ Mag')[0].summary).toBe('The festival returns in November')
    expect(parseFeed(WORDPRESS, 'Dancing Astronaut')[0].summary).toBe(
      'Four nights, four headliners.',
    )
  })

  it('finds the picture in a description, if there is one', () => {
    const [withPicture, without] = parseFeed(MIXMAG, 'Mixmag')
    expect(withPicture.imageUrl).toBe('https://cdn.example.com/radio.jpg?fit=cover&width=660')
    expect(without.imageUrl).toBeUndefined()
  })

  it('reads the date when the feed gives one, and leaves it out when it is blank', () => {
    expect(parseFeed(DJ_MAG, 'DJ Mag')[0].publishedAt).toBe('2026-11-16T16:20:08.000Z')
    expect(parseFeed(MIXMAG, 'Mixmag')[0].publishedAt).toBeUndefined()
  })

  it('decodes entities in titles', () => {
    expect(parseFeed(WORDPRESS, 'Dancing Astronaut')[0].title).toBe('XS’s reopening weekend & more')
  })

  it('drops stories whose link is not a web address', () => {
    const links = parseFeed(WORDPRESS, 'Dancing Astronaut').map((item) => item.link)
    expect(links).toEqual(['https://dancingastronaut.com/2026/11/xs-reopening/'])
  })

  it('turns away a page that is not a feed', () => {
    expect(() => parseFeed('<!DOCTYPE html><html>Just a moment...</html>', 'EDM.com')).toThrow(
      NewsFeedError,
    )
  })
})

describe('mixing the sources into one list', () => {
  const story = (source: string, n: number): NewsItem => ({
    title: `${source} ${n}`,
    link: `https://${source}.example/${n}`,
    source,
    summary: '',
  })

  it('takes the newest story from each source in turn, so no site crowds out the rest', () => {
    const mixed = mixSources([
      [story('a', 1), story('a', 2), story('a', 3)],
      [story('b', 1)],
      [story('c', 1), story('c', 2)],
    ])
    expect(mixed.map((item) => item.title)).toEqual(['a 1', 'b 1', 'c 1', 'a 2', 'c 2', 'a 3'])
  })

  it('shows a story only once when two feeds carry the same link', () => {
    const mixed = mixSources([[story('a', 1)], [story('a', 1), story('b', 1)]])
    expect(mixed.map((item) => item.title)).toEqual(['a 1', 'b 1'])
  })
})

describe('saying how long ago a story came out', () => {
  const now = Date.parse('2026-11-16T18:00:00Z')

  it('counts minutes, hours and days, then gives the date', () => {
    expect(timeAgo('2026-11-16T17:59:40Z', now)).toBe('just now')
    expect(timeAgo('2026-11-16T17:35:00Z', now)).toBe('25 min ago')
    expect(timeAgo('2026-11-16T15:00:00Z', now)).toBe('3 h ago')
    expect(timeAgo('2026-11-15T10:00:00Z', now)).toBe('1 day ago')
    expect(timeAgo('2026-11-13T10:00:00Z', now)).toBe('3 days ago')
    expect(timeAgo('2026-11-02T10:00:00Z', now)).toBe('Nov 2')
  })

  it('says "just now" for a time slightly in the future, as clocks differ', () => {
    expect(timeAgo('2026-11-16T18:02:00Z', now)).toBe('just now')
  })
})

describe('a picture for each story', () => {
  const story = (link: string, imageUrl?: string): NewsItem => ({
    title: 't',
    link,
    source: 's',
    summary: '',
    ...(imageUrl && { imageUrl }),
  })

  it('uses the picture from the feed when there is one', () => {
    expect(pictureFor(story('https://mixmag.net/read/a', 'https://cdn.example.com/a.jpg'))).toBe(
      'https://cdn.example.com/a.jpg',
    )
  })

  it("asks b2b's server for the article's share picture on sites that allow it", () => {
    expect(pictureFor(story('https://weraveyou.com/2026/11/fred-again/'))).toBe(
      '/api/news-picture?url=https%3A%2F%2Fweraveyou.com%2F2026%2F11%2Ffred-again%2F',
    )
  })

  it('gives no picture for sites that turn page readers away', () => {
    expect(pictureFor(story('https://djmag.com/news/x'))).toBeUndefined()
  })

  it("finds the share picture in an article's page", () => {
    const page = `<head><meta property="og:title" content="x" />
      <meta property="og:image" content="https://dancingastronaut.com/wp-content/uploads/xs.webp?a=1&amp;b=2" /></head>`
    expect(findSharePicture(page)).toBe(
      'https://dancingastronaut.com/wp-content/uploads/xs.webp?a=1&b=2',
    )
    expect(findSharePicture('<meta content="https://x.com/a.jpg" property="og:image">')).toBe(
      'https://x.com/a.jpg',
    )
    expect(
      findSharePicture('<meta property="og:image" content="javascript:alert(1)">'),
    ).toBeUndefined()
    expect(findSharePicture('<head></head>')).toBeUndefined()
  })
})
