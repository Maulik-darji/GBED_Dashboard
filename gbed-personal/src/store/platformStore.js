import { create } from 'zustand'
import { platforms } from '../config/platforms'

const KEY = 'gbed-personal-platform'

function load() {
  const saved = localStorage.getItem(KEY)
  return platforms.some((p) => p.id === saved && p.enabled) ? saved : 'social'
}

export const usePlatformStore = create((set) => ({
  platform: load(),
  setPlatform: (id) => {
    localStorage.setItem(KEY, id)
    set({ platform: id })
  },
}))
