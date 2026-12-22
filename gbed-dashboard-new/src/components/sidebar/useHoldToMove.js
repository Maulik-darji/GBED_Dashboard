import { useCallback, useEffect, useRef, useState } from 'react'
import { arrange, isFixed } from '../../store/sidebarLayoutStore'

const HOLD = 300 // ms to press before an item can be moved
const SLIP = 8 // px the pointer may slip during that time; more is a scroll or a swipe
const EDGE = 36 // px from the menu's top or bottom where it scrolls by itself

// Press and hold a sidebar item, then drag it up or down, with a mouse or a finger.
// A short press still clicks. The other items make room while you drag; the new
// order is kept on release, and Escape puts everything back.
//   asideRef  the sidebar; its items carry data-part, its menu is the <nav>
//   onDrop    called with the new layout
// → { drag: { part, layout, box, moved } | null, ghostRef, start }
export default function useHoldToMove({ layout, asideRef, onDrop }) {
  const [drag, setDrag] = useState(null)
  const ghostRef = useRef(null)
  const stopRef = useRef(null)
  useEffect(() => () => stopRef.current?.(), [])

  const start = useCallback((e, part) => {
    const row = e.currentTarget
    if (e.button !== 0 || !e.isPrimary || isFixed(part) || stopRef.current) return
    // Presses inside an open menu or dialog belong to that menu, not to the item
    const at = row.getBoundingClientRect()
    if (!row.contains(e.target) || e.target.closest('[role=listbox],[role=dialog],[data-menu]')) return
    if (e.clientY < at.top || e.clientY > at.bottom || e.clientX > at.right) return

    const { pointerId, clientX: x0, clientY: y0, target } = e
    let now = null // the drag, once the item is picked up
    let y = y0
    let scroller

    const place = () => {
      if (ghostRef.current) ghostRef.current.style.transform = `translateY(${y - y0}px)`
      const nav = asideRef.current?.querySelector('nav')?.getBoundingClientRect()
      if (!nav) return
      // An empty bottom area has no height of its own: the last bit of the menu leads to it
      const bottomTop = now.layout.bottom.length ? nav.bottom : nav.bottom - 20
      const zone = y < nav.top ? 'top' : y > bottomTop ? 'bottom' : 'middle'
      const middle = at.top + at.height / 2 + y - y0
      const before = [...asideRef.current.querySelectorAll('[data-part]')]
        .filter((el) => el.dataset.part !== part && !isFixed(el.dataset.part) && now.layout[zone].includes(el.dataset.part))
        .find((el) => {
          const r = el.getBoundingClientRect()
          return middle < r.top + r.height / 2
        })?.dataset.part ?? null
      if (now.moved && now.zone === zone && now.before === before) return
      now = { ...now, moved: true, zone, before, layout: arrange(now.layout, part, zone, before) }
      setDrag(now)
    }

    const pickUp = () => {
      now = { part, layout, moved: false, box: { left: at.left, top: at.top, width: at.width } }
      setDrag(now)
      if (e.pointerType === 'touch') navigator.vibrate?.(10)
      scroller = setInterval(() => {
        const nav = asideRef.current?.querySelector('nav')
        if (!now.moved || !nav) return
        const r = nav.getBoundingClientRect()
        const by = y > r.top && y < r.top + EDGE ? -6 : y < r.bottom && y > r.bottom - EDGE ? 6 : 0
        const was = nav.scrollTop
        if (by) nav.scrollTop += by
        if (nav.scrollTop !== was) place()
      }, 16)
    }
    const timer = setTimeout(pickUp, HOLD)

    const stop = () => {
      clearTimeout(timer)
      clearInterval(scroller)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', stop)
      window.removeEventListener('blur', stop)
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('contextmenu', onContext, true)
      target.removeEventListener('touchmove', onTouch)
      stopRef.current = null
      setDrag(null)
    }
    const onMove = (ev) => {
      if (ev.pointerId !== pointerId) return
      const slipped = Math.hypot(ev.clientX - x0, ev.clientY - y0)
      if (!now) {
        if (slipped > SLIP) stop()
        return
      }
      if (!now.moved && slipped < 4) return
      y = ev.clientY
      place()
    }
    const onUp = (ev) => {
      if (ev.pointerId !== pointerId) return
      const done = now
      stop()
      if (!done?.moved) return // not moved: a normal click
      noClick(false)
      onDrop(done.layout)
    }
    const onKey = (ev) => {
      if (ev.key !== 'Escape' || !now) return
      ev.preventDefault()
      ev.stopPropagation()
      if (now.moved) noClick(true)
      stop()
    }
    // A long press on a phone would open the link's own menu
    const onContext = (ev) => ev.pointerType === 'touch' && ev.preventDefault()
    // Once picked up, a finger moves the item and no longer scrolls the menu. On the
    // pressed element itself: touches keep going there even when it leaves the page.
    const onTouch = (ev) => now && ev.cancelable && ev.preventDefault()

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', stop)
    window.addEventListener('blur', stop)
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('contextmenu', onContext, true)
    target.addEventListener('touchmove', onTouch, { passive: false })
    stopRef.current = stop
  }, [layout, asideRef, onDrop])

  return { drag, ghostRef, start }
}

// Letting go after a drag must not also open the item.
// `held`: the button is still down (Escape), so wait until it is let go.
function noClick(held) {
  const block = (e) => {
    e.preventDefault()
    e.stopPropagation()
  }
  const clear = () => setTimeout(() => window.removeEventListener('click', block, true), 50)
  window.addEventListener('click', block, { capture: true, once: true })
  if (held) window.addEventListener('pointerup', clear, { once: true })
  else clear()
}
