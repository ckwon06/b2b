import { useCallback, useEffect, useRef, useState } from 'react'

/** The distance between the starts of two cards in the row. */
function cardStep(row: HTMLElement): number {
  const [first, second] = row.children as HTMLCollectionOf<HTMLElement>
  return second ? second.offsetLeft - first.offsetLeft : row.clientWidth
}

/**
 * A sideways row of cards, for the ‹ › buttons: whether it can move either
 * way, and a way to move it by however many cards fit on screen. Swiping the
 * row updates both ends too. `count` is the number of cards, so the ends are
 * worked out again when cards are added.
 */
export function useCardRow<T extends HTMLElement>(count: number) {
  const row = useRef<T>(null)
  const [ends, setEnds] = useState({ atStart: true, atEnd: true })

  useEffect(() => {
    const list = row.current
    if (!list) return
    const follow = () =>
      setEnds({
        atStart: list.scrollLeft <= 1,
        atEnd: list.scrollLeft + list.clientWidth >= list.scrollWidth - 1,
      })
    follow()
    list.addEventListener('scroll', follow, { passive: true })
    return () => list.removeEventListener('scroll', follow)
  }, [count])

  /** Moves a screenful of cards: 1 for later ones, -1 for earlier ones, 0 back to the start. */
  const move = useCallback((direction: -1 | 0 | 1) => {
    const list = row.current
    if (!list) return
    const step = cardStep(list)
    const perScreen = Math.max(1, Math.floor(list.clientWidth / step))
    const left = direction === 0 ? 0 : list.scrollLeft + direction * perScreen * step
    list.scrollTo({ left, behavior: 'smooth' })
  }, [])

  return { row, ...ends, move }
}
