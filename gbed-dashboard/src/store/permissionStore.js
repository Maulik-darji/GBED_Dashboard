import { create } from 'zustand'
import { navItems } from '../config/navigation'

const KEY = 'gbed-permissions'

// Which pages each non-admin role can open. Admin always has everything.
const defaults = {
  team: { master: true, home: true, posts: true, approvals: true, researcher: true, poster: true, media: true, planner: true },
}

// Merge saved choices over the defaults per role, so pages added later
// (like Media Collector) start with their default instead of "off".
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) || {}
    return Object.fromEntries(
      Object.entries(defaults).map(([role, perms]) => [role, { ...perms, ...saved[role] }]),
    )
  } catch {
    return defaults
  }
}

export const usePermissionStore = create((set, get) => ({
  permissions: load(),

  can: (role, key) => {
    const item = navItems.find((i) => i.key === key)
    if (role === 'admin') return true
    if (!item || item.adminOnly) return false
    return Boolean(get().permissions[role]?.[key])
  },

  toggle: (role, key) => {
    const permissions = {
      ...get().permissions,
      [role]: { ...get().permissions[role], [key]: !get().permissions[role]?.[key] },
    }
    localStorage.setItem(KEY, JSON.stringify(permissions))
    set({ permissions })
  },
}))
