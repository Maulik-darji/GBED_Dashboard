import { create } from 'zustand'
import { users } from '../data/users'

const KEY = 'gbed-user'

function loadUser() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || null
  } catch {
    return null
  }
}

export const useAuthStore = create((set, get) => ({
    //set, get in Create update the stores state, - set → Used to update the store's state. get → Used to read the store's current state.
  user: loadUser(),


  login: (email, password) => {
    const found = users.find(
      (u) => u.email.toLowerCase() === email.trim().toLowerCase() && u.password === password
    )
    if (!found) return { ok: false, error: 'Incorrect email or password.' }

    const { password: _omit, ...safeUser } = found
    localStorage.setItem(KEY, JSON.stringify(safeUser))
    set({ user: safeUser })
    return { ok: true }
  },
  

  logout: () => {
    localStorage.removeItem(KEY)
    set({ user: null })
  },

  hasAccount: (email) =>
    users.some((u) => u.email.toLowerCase() === email.trim().toLowerCase()),

  hasRole: (...roles) => roles.includes(get().user?.role),
}))