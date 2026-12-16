import { useCallback, useEffect, useState } from 'react'
import type { NewsResponse } from './news'

export type NewsState =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'ready'; news: NewsResponse; updatedAt: Date }

function isNewsResponse(value: unknown): value is NewsResponse {
  const body = value as NewsResponse | null
  return Array.isArray(body?.items) && Array.isArray(body?.unreachable)
}

/** The latest DJ news from b2b's /api/news, loaded when the page opens and again on refresh(). */
export function useNews() {
  const [state, setState] = useState<NewsState>({ status: 'loading' })
  const [refreshes, setRefreshes] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/news', { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: unknown) => {
        setState(
          isNewsResponse(body)
            ? { status: 'ready', news: body, updatedAt: new Date() }
            : { status: 'failed' },
        )
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: 'failed' })
      })
    return () => controller.abort()
  }, [refreshes])

  const refresh = useCallback(() => {
    setState({ status: 'loading' })
    setRefreshes((count) => count + 1)
  }, [])

  return { state, refresh }
}
