import { useLayoutEffect, useState } from 'react'

const GAP = 8

// Style for a menu of the sidebar, so it is fully visible wherever its button was
// moved to: fixed, so the scrolling part of the sidebar can't cut it off, and
// opening towards the side with more room.
// beside: 'always' right of the button, 'desktop' only on large screens, 'never' below / above it.
export default function useMenuPlace(open, ref, beside) {
  const [style, setStyle] = useState({ position: 'fixed', visibility: 'hidden' })
  useLayoutEffect(() => {
    if (!open) return undefined
    const place = () => {
      const r = ref.current?.getBoundingClientRect()
      if (!r) return
      const height = window.innerHeight
      const side = beside === 'always' || (beside === 'desktop' && window.innerWidth >= 1024)
      const below = height - (side ? r.top : r.bottom)
      const above = side ? r.bottom : r.top
      const up = below < 320 && above > below
      const gap = side ? 0 : GAP
      setStyle({
        position: 'fixed',
        left: side ? r.right + GAP + 4 : r.left,
        maxHeight: (up ? above : below) - gap - GAP,
        ...(up ? { bottom: height - above + gap } : { top: height - below + gap }),
        ...(beside === 'desktop' && !side && { width: r.width }),
      })
    }
    place()
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    return () => {
      window.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
    }
  }, [open, ref, beside])
  return style
}
