import { create } from 'zustand'

const KEY = 'gbed-theme'
const media = window.matchMedia('(prefers-color-scheme: dark)')

// 'light' | 'dark' | 'system'
function getInitialTheme() {
  const saved = localStorage.getItem(KEY)
  return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system'
}

function resolve(theme) {
  if (theme === 'system') return media.matches ? 'dark' : 'light'
  return theme
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = resolve(theme)
  localStorage.setItem(KEY, theme)
}

export const useThemeStore = create((set, get) => ({
  theme: getInitialTheme(), // what the user picked
  resolved: resolve(getInitialTheme()), // what is actually on screen

  setTheme: (theme) => {
    applyTheme(theme)
    set({ theme, resolved: resolve(theme) })
  },

  toggleTheme: () => {
    get().setTheme(get().resolved === 'dark' ? 'light' : 'dark')
  },
}))

// follow the OS when the user picked "system"
media.addEventListener('change', () => {
  const { theme, setTheme } = useThemeStore.getState()
  if (theme === 'system') setTheme('system')
})
