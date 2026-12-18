import { create } from 'zustand'
import { navItems } from '../config/navigation'

// The sidebar is three areas: top, menu (scrolls, takes the free space) and bottom.
// Each area holds an ordered list of parts. Any part can be moved to any area.
const KEY = 'gbed-personal-sidebar-layout'

export const ZONES = [
  { id: 'top', label: 'Top' },
  { id: 'middle', label: 'Menu' },
  { id: 'bottom', label: 'Bottom' },
]

// Names shown while rearranging, for parts that are not pages
export const partLabels = {
  platform: 'Work selector',
  company: 'Company selector',
  'title:ai': '“AI Center” heading',
  gap: 'Empty space',
  create: 'Create post button',
  notifications: 'Notifications',
  user: 'Account',
}

export const DEFAULT_LAYOUT = {
  top: ['platform', 'company'],
  middle: ['master', 'home', 'approvals', 'title:ai', 'publisher', 'researcher', 'poster', 'media', 'gap', 'posts', 'planner', 'settings'],
  bottom: ['create', 'notifications', 'user'],
}

// Headings and spacing are not clickable: they stay where they are and only
// the clickable items move around them.
export const FIXED = ['title:ai', 'gap']
export const isFixed = (p) => FIXED.includes(p)

// Put the fixed parts back at their default area and position
function pinFixed(layout) {
  const out = Object.fromEntries(ZONES.map(({ id }) => [id, layout[id].filter((p) => !isFixed(p))]))
  for (const { id } of ZONES) {
    DEFAULT_LAYOUT[id].forEach((p, i) => {
      if (isFixed(p)) out[id].splice(Math.min(i, out[id].length), 0, p)
    })
  }
  return out
}

const allParts = [...Object.keys(partLabels), ...navItems.map((i) => i.key)]

// Keep a saved layout valid: drop unknown parts, add parts that are new since it was saved.
function clean(saved) {
  const seen = new Set()
  const layout = {}
  for (const { id } of ZONES) {
    layout[id] = []
    for (const p of saved?.[id] || []) {
      if (allParts.includes(p) && !seen.has(p)) {
        layout[id].push(p)
        seen.add(p)
      }
    }
  }
  // Parts added to the app since the layout was saved go to their default spot
  for (const { id } of ZONES) {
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
// a spot the user picked in "Edit sidebar" is left alone.
const POSTS_MOVED = 'gbed-personal-sidebar-posts-by-planner'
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

export const useSidebarLayout = create((set, get) => ({
  layout: read(),
  editing: false,
  setEditing: (editing) => set({ editing }),

  // Put `part` into `zone` at position `index` (before the part now at that index).
  // Fixed parts never move; they are put back at their own position afterwards.
  move: (part, zone, index) => {
    if (isFixed(part)) return
    const cur = get().layout
    // How many movable parts come before `index` in the target area (not counting `part`)
    const slot = cur[zone].slice(0, index).filter((p) => p !== part && !isFixed(p)).length
    const layout = Object.fromEntries(ZONES.map(({ id }) => [id, cur[id].filter((p) => p !== part && !isFixed(p))]))
    layout[zone].splice(Math.min(slot, layout[zone].length), 0, part)
    set(save(pinFixed(layout)))
  },

  // One step up or down past the next clickable item; at the edge of an area it moves into the next area
  step: (part, dir) => {
    const { layout, move } = get()
    const z = ZONES.findIndex(({ id }) => layout[id].includes(part))
    const zone = ZONES[z].id
    const list = layout[zone]
    const i = list.indexOf(part)
    let j = i + dir
    while (j >= 0 && j < list.length && isFixed(list[j])) j += dir
    if (j >= 0 && j < list.length) return move(part, zone, dir < 0 ? j : j + 1)
    const nz = ZONES[z + dir]
    if (nz) move(part, nz.id, dir < 0 ? layout[nz.id].length : 0)
  },

  reset: () => set(save(clean(DEFAULT_LAYOUT))),
}))
