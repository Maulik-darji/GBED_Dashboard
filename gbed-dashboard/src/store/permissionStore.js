import { create } from 'zustand'
import { navItems } from '../config/navigation'
import { api } from '../services/api'
import { useAuthStore } from './authStore'
import { useDirectoryStore } from './directoryStore'

// Admin side of access control (Settings). Everything is saved on the server,
// so the rules are the same in every browser:
//   access.roles[role][page]   the common rule for a role
//   access.users[email][page]  per-person exceptions (missing = follows the role)
// To check the signed-in person, use useAuthStore's canOpen(page) instead.
export const usePermissionStore = create((set, get) => ({
  people: [],
  access: { roles: {}, users: {} },
  storeReady: true,
  domains: [], // company email domains new people must use
  temporaryHours: 72,
  status: 'idle', // 'idle' | 'loading' | 'ready' | 'error'
  error: '',

  load: async () => {
    set({ status: get().status === 'ready' ? 'ready' : 'loading', error: '' })
    try {
      const data = await api('/admin/people')
      set({ people: data.people, access: data.access, storeReady: data.store.ready, domains: data.domains || [], temporaryHours: data.temporaryHours || 72, status: 'ready' })
    } catch (err) {
      // A failed refresh keeps the list that is already on screen
      set({ status: get().status === 'ready' ? 'ready' : 'error', error: err.message })
    }
  },

  // One change on the server; the reply is the new state of everything.
  // "add" and "reset-password" also return the temporary password, once.
  act: async (body) => {
    try {
      const data = await api('/admin/people', { method: 'POST', body })
      set({ people: data.people, access: data.access, storeReady: data.store.ready, error: '' })
      useDirectoryStore.getState().load() // names in approver lists etc.
      useAuthStore.getState().refresh()
      return { ok: true, temporaryPassword: data.temporaryPassword, email: data.email }
    } catch (err) {
      set({ error: err.message })
      return { ok: false, error: err.message }
    }
  },

  /** Common rule: can everyone with this role open the page? */
  can: (role, key) => {
    const item = navItems.find((i) => i.key === key)
    if (role === 'admin') return true
    if (!item || item.adminOnly) return false
    return Boolean(get().access.roles[role]?.[key])
  },

  /** This person's own rule for a page: true / false, or undefined = follows the role */
  rule: (email, key) => get().access.users[email]?.[key],

  /** What this person can actually open */
  canPerson: (person, key) => {
    if (person.role === 'admin') return true
    const own = get().rule(person.email, key)
    return own === undefined ? get().can(person.role, key) : own
  },

  toggleRole: (role, key) => get().act({ action: 'role-page', role, page: key, on: !get().can(role, key) }),
  setPersonRule: (email, key, value) => get().act({ action: 'user-page', email, page: key, value }),
}))
