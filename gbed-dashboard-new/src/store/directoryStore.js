import { create } from 'zustand'
import { users as seed } from '../data/users'
import { api } from '../services/api'

// Everyone who can sign in (names for approvers, authors, the Settings lists).
// Loaded from the server after sign-in; the two built-in people until then.
export const useDirectoryStore = create((set) => ({
  people: seed,
  load: async () => {
    try {
      const { users } = await api('/users')
      if (Array.isArray(users) && users.length) set({ people: users })
    } catch {
      // keep what we have
    }
  },
}))

/** Everyone, outside React (stays current once the list has loaded). */
export const people = () => useDirectoryStore.getState().people
export const personByEmail = (email) => people().find((u) => u.email === email)
