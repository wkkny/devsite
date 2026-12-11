import { useCallback, useSyncExternalStore } from 'react'

export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

/** A phone: a touch screen narrower than Tailwind's `sm` breakpoint. The résumé viewer is too cramped to read here. Tablets and narrow desktop windows don't count. */
export const PHONE_QUERY = '(max-width: 639px) and (pointer: coarse)'

let cachedMatchMedia: typeof window.matchMedia | null = null
const mediaQueryCache = new Map<string, MediaQueryList>()

function getMediaQuery(query: string): MediaQueryList {
  if (cachedMatchMedia !== window.matchMedia) {
    cachedMatchMedia = window.matchMedia
    mediaQueryCache.clear()
  }
  let mediaQuery = mediaQueryCache.get(query)
  if (!mediaQuery) {
    mediaQuery = window.matchMedia(query)
    mediaQueryCache.set(query, mediaQuery)
  }
  return mediaQuery
}

/** A one-off check, for code outside React or inside an event handler. Components should use `useReducedMotion()`. */
export function prefersReducedMotion() {
  return getMediaQuery(REDUCED_MOTION_QUERY).matches
}

/** Whether a media query matches, kept in sync as it changes. False while rendering on the server. */
export function useMediaQuery(query: string) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mediaQuery = getMediaQuery(query)
      mediaQuery.addEventListener('change', onChange)
      return () => mediaQuery.removeEventListener('change', onChange)
    },
    [query],
  )
  return useSyncExternalStore(subscribe, () => getMediaQuery(query).matches, () => false)
}

/** Whether the user prefers reduced motion, kept in sync as the OS setting changes. */
export function useReducedMotion() {
  return useMediaQuery(REDUCED_MOTION_QUERY)
}
