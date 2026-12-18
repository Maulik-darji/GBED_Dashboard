import { create } from 'zustand'
import { api } from '../services/api'

// Who is signed in. The server decides (signed HttpOnly cookie); this store only
// mirrors its answer in memory. Nothing about the session is kept in
// localStorage, so editing browser storage cannot change anyone's role.
// Every server route checks the role again on its own.
export const useAuthStore = create((set, get) => ({
  user: null,
  status: 'loading', // 'loading' | 'ready'
  providers: { code: true, microsoft: false },

  // Called once when the app starts
  init: async () => {
    try {
      const [session, providers] = await Promise.all([
        api('/auth/session'),
        api('/auth/providers').catch(() => get().providers),
      ])
      set({ user: session.user, providers, status: 'ready' })
    } catch {
      set({ user: null, status: 'ready' })
    }
  },

  login: async (email, code) => {
    try {
      const { user } = await api('/auth/login', { method: 'POST', body: { email: email.trim(), code } })
      set({ user })
      return { ok: true }
    } catch (err) {
      return { ok: false, error: err.message, status: err.status }
    }
  },

  logout: async () => {
    try {
      await api('/auth/logout', { method: 'POST' })
    } finally {
      set({ user: null })
    }
  },

  // The server ended the session (expired, or the person was removed)
  expire: () => set({ user: null }),

  hasRole: (...roles) => roles.includes(get().user?.role),
}))

// Re-check the session when someone returns to the tab, so an expired sign-in
// is noticed straight away instead of on the next action.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', async () => {
    const { user, expire } = useAuthStore.getState()
    if (document.visibilityState !== 'visible' || !user) return
    try {
      const { user: current } = await api('/auth/session')
      if (!current) expire()
    } catch {
      // offline: keep the page as it is
    }
  })
}
