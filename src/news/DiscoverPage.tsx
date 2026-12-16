import { useState } from 'react'
import { IdsSection } from '../ids/IdsSection'
import { NEWS_SOURCES, type NewsItem, pictureFor, timeAgo } from './news'
import { useCardRow } from './useCardRow'
import { useNews } from './useNews'
import './Discover.css'
import { BlurIn } from '../layout/BlurIn'

const PAGE_SIZE = 5
const clockTime = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' })

function listNames(names: string[]): string {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
}

function NewsPicture({ story }: { story: NewsItem }) {
  const [failed, setFailed] = useState(false)
  const picture = pictureFor(story)
  if (!picture || failed) {
    return (
      <span className="news-picture news-picture-plain" aria-hidden="true">
        {story.source}
      </span>
    )
  }
  return (
    <img
      className="news-picture"
      src={picture}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
    />
  )
}

function NewsCard({ story }: { story: NewsItem }) {
  return (
    <li>
      <a className="news-card" href={story.link} target="_blank" rel="noopener noreferrer">
        <NewsPicture story={story} />
        <span className="news-meta">
          {story.source}
          {story.publishedAt && ` · ${timeAgo(story.publishedAt)}`}
        </span>
        <span className="news-title">{story.title}</span>
        {story.summary && <span className="news-excerpt">{story.summary}</span>}
      </a>
    </li>
  )
}

/** DJ news from several sites in one sideways row, five at a time. */
function NewsSection() {
  const { state, refresh } = useNews()
  const [shownCount, setShownCount] = useState(PAGE_SIZE)
  const stories = state.status === 'ready' ? state.news.items : []
  const unreachable = state.status === 'ready' ? state.news.unreachable : []
  const cardCount = Math.min(shownCount, stories.length) + (shownCount < stories.length ? 1 : 0)
  const { row, atStart, atEnd, move } = useCardRow<HTMLUListElement>(cardCount)

  const refreshNews = () => {
    setShownCount(PAGE_SIZE)
    move(0)
    refresh()
  }

  return (
    <section className="discover-section" aria-labelledby="news-heading">
      <div className="section-head">
        <BlurIn id="news-heading" text="~Latest news" />
        <span className="section-note">
          {state.status === 'loading' && 'Loading…'}
          {state.status === 'ready' && `Updated ${clockTime.format(state.updatedAt)}`}
        </span>
        <div className="section-actions">
          <button
            type="button"
            className="icon-button"
            onClick={refreshNews}
            disabled={state.status === 'loading'}
            aria-label="Refresh news"
            title="Refresh news"
          >
            ↻
          </button>
          <button
            type="button"
            className="icon-button"
            onClick={() => move(-1)}
            disabled={atStart}
            aria-label="Earlier stories"
            title="Earlier stories"
          >
            ‹
          </button>
          <button
            type="button"
            className="icon-button"
            onClick={() => move(1)}
            disabled={atEnd}
            aria-label="Later stories"
            title="Later stories"
          >
            ›
          </button>
        </div>
      </div>

      {state.status === 'loading' && (
        <ul className="news-row" aria-hidden="true">
          {Array.from({ length: 4 }, (_, index) => (
            <li key={index} className="news-card news-card-loading" />
          ))}
        </ul>
      )}

      {state.status === 'failed' && (
        <p className="section-message" role="alert">
          Couldn't load the news. Check your internet connection, then{' '}
          <button type="button" className="text-button" onClick={refreshNews}>
            try again
          </button>
          .
        </p>
      )}

      {state.status === 'ready' && stories.length === 0 && (
        <p className="section-message">
          No news right now: none of the sites answered. Try ↻ in a minute.
        </p>
      )}

      {stories.length > 0 && (
        <ul className="news-row" ref={row}>
          {stories.slice(0, shownCount).map((story) => (
            <NewsCard key={story.link} story={story} />
          ))}
          {shownCount < stories.length && (
            <li>
              <button
                type="button"
                className="news-card news-more"
                onClick={() => setShownCount((count) => count + PAGE_SIZE)}
              >
                5 more stories
                <span className="section-note">{stories.length - shownCount} left</span>
              </button>
            </li>
          )}
        </ul>
      )}

      <p className="section-note">
        From {listNames(NEWS_SOURCES.map((source) => source.name))}.
        {stories.length > 0 &&
          unreachable.length > 0 &&
          ` ${listNames(unreachable)} couldn't be reached just now.`}
      </p>
    </section>
  )
}

export function DiscoverPage() {
  return (
    <div className="discover">
      <BlurIn as="h1" className="page-title" text="Discover" />
      <IdsSection />
      <NewsSection />
    </div>
  )
}
