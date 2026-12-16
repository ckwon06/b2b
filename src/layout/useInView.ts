import { useEffect, useRef, useState } from 'react'

/**
 * Whether the element has scrolled into view yet. Once it has, it stays true, so things
 * that animate in (headings, cards) only do it once.
 */
export function useInView<T extends Element>() {
  const ref = useRef<T | null>(null)
  // a browser that can't watch scrolling just shows everything at once
  const [inView, setInView] = useState(() => !('IntersectionObserver' in window))

  useEffect(() => {
    const element = ref.current
    if (!element || inView) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true)
          observer.disconnect()
        }
      },
      { rootMargin: '0px 0px -10% 0px' },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [inView])

  return { ref, inView }
}
