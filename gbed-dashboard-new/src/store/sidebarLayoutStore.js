import { create } from 'zustand'
import { navItems } from '../config/navigation'

// The sidebar is three areas: top, menu (scrolls, takes the free space) and bottom.
// Each area holds an ordered list of parts. Any part can be moved to any area.
const KEY = 'gbed-sidebar-layout'

const ZONES = ['top', 'middle', 'bottom']

// Parts that are not pages
const OTHER_PARTS = ['platform', 'company', 'title:ai', 'gap', 'create', 'notifications', 'user']

const DEFAULT_LAYOUT = {
  top: ['platform', 'company'],
  middle: ['master', 'home', 'approvals', 'title:ai', 'researcher', 'poster', 'gap', 'posts', 'planner', 'settings'],
  bottom: ['create', 'notifications', 'user'],
}

// Headings and spacing are not clickable: they stay where they are and only
// the clickable items move around them.
const FIXED = ['title:ai', 'gap']
export const isFixed = (p) => FIXED.includes(p)

// Put the fixed parts back at their default area and position
function pinFixed(layout) {
  const out = Object.fromEntries(ZONES.map((id) => [id, layout[id].filter((p) => !isFixed(p))]))
  for (const id of ZONES) {
    DEFAULT_LAYOUT[id].forEach((p, i) => {
      if (isFixed(p)) out[id].splice(Math.min(i, out[id].length), 0, p)
    })
  }
  return out
}

const allParts = [...OTHER_PARTS, ...navItems.map((i) => i.key)]

// Keep a saved layout valid: drop unknown parts, add parts that are new since it was saved.
function clean(saved) {
  const seen = new Set()
  const layout = {}
  for (const id of ZONES) {
    layout[id] = []
    for (const p of saved?.[id] || []) {
      if (allParts.includes(p) && !seen.has(p)) {
        layout[id].push(p)
        seen.add(p)
      }
    }
  }
  // Parts added to the app since the layout was saved go to their default spot
  for (const id of ZONES) {
    DEFAULT_LAYOUT[id].forEach((p, i) => {
      if (!seen.has(p)) {
        layout[id].splice(Math.min(i, layout[id].length), 0, p)
        seen.add(p)
      }
    })
  }
  return pinFixed(layout)
}

// Posts used to sit under Dashboard by default and now sits above Planner.
// A saved layout that still has it in the old default spot is moved once;
// a spot the user picked is left alone.
const POSTS_MOVED = 'gbed-sidebar-posts-by-planner'
function movePostsOnce(saved) {
  if (localStorage.getItem(POSTS_MOVED)) return saved
  localStorage.setItem(POSTS_MOVED, '1')
  const middle = saved?.middle
  if (!Array.isArray(middle) || !middle.includes('planner')) return saved
  const at = middle.indexOf('posts')
  if (at < 1 || middle[at - 1] !== 'home') return saved
  const rest = middle.filter((p) => p !== 'posts')
  rest.splice(rest.indexOf('planner'), 0, 'posts')
  const layout = { ...saved, middle: rest }
  localStorage.setItem(KEY, JSON.stringify(layout))
  return layout
}

function read() {
  try {
    return clean(movePostsOnce(JSON.parse(localStorage.getItem(KEY))))
  } catch {
    return clean(DEFAULT_LAYOUT)
  }
}

function save(layout) {
  localStorage.setItem(KEY, JSON.stringify(layout))
  return { layout }
}

/**
 * The layout with `part` moved into `zone`, in front of the part `before` (null: at the end).
 * Fixed parts never move; they are put back at their own position afterwards.
 */
export function arrange(layout, part, zone, before) {
  if (isFixed(part)) return layout
  const next = Object.fromEntries(ZONES.map((id) => [id, layout[id].filter((p) => p !== part && !isFixed(p))]))
  const at = before ? next[zone].indexOf(before) : -1
  next[zone].splice(at < 0 ? next[zone].length : at, 0, part)
  return pinFixed(next)
}

/**
 * The layout with `part` one step up (-1) or down (1) past the next item the person
 * can see; at the edge of an area it goes into the next area.
 */
export function stepped(layout, part, dir, visible = () => true) {
  const z = ZONES.findIndex((id) => layout[id].includes(part))
  const items = (zone) => layout[zone].filter((p) => !isFixed(p) && (p === part || visible(p)))
  const list = items(ZONES[z])
  const i = list.indexOf(part)
  if (list[i + dir]) return arrange(layout, part, ZONES[z], dir < 0 ? list[i - 1] : list[i + 2] ?? null)
  const next = ZONES[z + dir]
  return next ? arrange(layout, part, next, dir < 0 ? null : items(next)[0] ?? null) : layout
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
/** Has the person changed the order? */
export const isRearranged = (layout) => !same(layout, clean(DEFAULT_LAYOUT))

export const useSidebarLayout = create((set) => ({
  layout: read(),
  setLayout: (layout) => set(save(layout)),
  reset: () => set(save(clean(DEFAULT_LAYOUT))),
}))
