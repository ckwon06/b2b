import { useEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router'

/**
 * Opens each new page at its top, as a fresh page load would. Without this, signing in landed
 * on Home scrolled down to the Spotify section. Back and forward (POP) are left alone, so the
 * browser can return to where the user was; links to a #section scroll there themselves.
 */
export function useScrollToTop() {
  const { pathname, hash } = useLocation()
  const navigationType = useNavigationType()
  useEffect(() => {
    if (navigationType !== 'POP' && !hash) window.scrollTo(0, 0)
  }, [pathname, hash, navigationType])
}
