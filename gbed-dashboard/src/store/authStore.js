import { create } from 'zustand'
import { api } from '../services/api'
import { clearPageState, keepStateFor } from '../hooks/usePageState'
import { useDirectoryStore } from './directoryStore'

// The server being briefly unavailable is not the same as being signed out
async function sessionWithRetry(tries = 3) {
  try {
    return await api('/auth/session')
  } catch (err) {
    if (tries <= 1 || (err.status > 0 && err.status < 500)) throw err
    await new Promise((r) => setTimeout(r, 1500))
    return sessionWithRetry(tries - 1)
  }
}

// Who is signed in. The server decides (signed HttpOnly cookie); this store only
// mirrors its answer in memory. Nothing about the session is kept in
// localStorage, so editing browser storage cannot change anyone's role.
// Every server route checks the role again on its own.
export const useAuthStore = create((set, get) => ({
  user: null,
  status: 'loading', // 'loading' | 'ready'
  providers: { microsoft: false },

  // Called once when the app starts
  init: async () => {
    try {
      const [session, providers] = await Promise.all([
        sessionWithRetry(),
        api('/auth/providers').catch(() => get().providers),
      ])
      if (session.user) keepStateFor(session.user.email)
      set({ user: session.user, providers, status: 'ready' })
      if (session.user && !session.user.mustChangePassword) useDirectoryStore.getState().load()
    } catch {
      set({ user: null, status: 'ready' })
    }
  },

  login: async (email, password) => {
    try {
      const { user } = await api('/auth/login', { method: 'POST', body: { email: email.trim(), password } })
      keepStateFor(user.email)
      set({ user })
      if (!user.mustChangePassword) useDirectoryStore.getState().load()
      return { ok: true }
    } catch (err) {
      return { ok: false, error: err.message, status: err.status, retryAfter: err.retryAfter || 0 }
    }
  },

  // Choose a new password (required after signing in with a temporary one from IT)
  changePassword: async (current, password) => {
    try {
      const { user } = await api('/auth/password', { method: 'POST', body: { current, password } })
      set({ user })
      useDirectoryStore.getState().load()
      return { ok: true }
    } catch (err) {
      return { ok: false, error: err.message, status: err.status, retryAfter: err.retryAfter || 0 }
    }
  },

  // Change your own name (the server refuses one that is taken)
  changeName: async (name) => {
    try {
      const { user } = await api('/auth/name', { method: 'POST', body: { name } })
      set({ user })
      useDirectoryStore.getState().load()
      return { ok: true }
    } catch (err) {
      return { ok: false, error: err.message }
    }
  },

  // Fetch the session again, e.g. after the admin changed someone's pages
  refresh: async () => {
    try {
      const { user } = await api('/auth/session')
      // Someone else signed in from another tab: start clean, so they don't see this person's work
      if (user && get().user && user.email !== get().user.email) {
        keepStateFor(user.email)
        window.location.reload()
        return
      }
      set({ user })
    } catch {
      // offline: keep the page as it is
    }
  },

  /** Can the signed-in person open this page? (role rule + their own exceptions, from the server) */
  canOpen: (key) => {
    const user = get().user
    if (!user) return false
    if (user.role === 'admin') return true
    return Array.isArray(user.pages) && user.pages.includes(key)
  },

  // → { ok, error }. Only signed out when the server says so: the cookie is its own.
  logout: async () => {
    try {
      await api('/auth/logout', { method: 'POST' })
    } catch (err) {
      if (err.status !== 401) return { ok: false, error: `You are still signed in. ${err.message}` }
    }
    clearPageState() // the next person on this computer starts fresh
    set({ user: null })
    return { ok: true }
  },

  // The server ended the session (expired, or the person was removed)
  expire: () => set({ user: null }),

  hasRole: (...roles) => roles.includes(get().user?.role),
}))

// Re-check the session when someone returns to the tab, and every minute, so
// an expired sign-in, or pages the admin just gave or took away, show up
// without a reload.
if (typeof document !== 'undefined') {
  const recheck = () => {
    if (document.visibilityState === 'visible' && useAuthStore.getState().user) useAuthStore.getState().refresh()
  }
  document.addEventListener('visibilitychange', recheck)
  setInterval(recheck, 60_000)
}
