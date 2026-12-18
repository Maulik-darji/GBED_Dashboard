import { useSyncExternalStore } from 'react'

/** true while the window matches, e.g. useMediaQuery('(min-width: 1024px)') */
export default function useMediaQuery(query) {
  return useSyncExternalStore(
    (changed) => {
      const m = window.matchMedia(query)
      m.addEventListener('change', changed)
      return () => m.removeEventListener('change', changed)
    },
    () => window.matchMedia(query).matches,
  )
}
