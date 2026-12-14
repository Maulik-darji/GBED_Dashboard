import { create } from 'zustand'

const KEY = 'gbed-theme'
const LIGHT_DEFAULT = 'gbed-theme-light-default' // set once the light default has been applied
const media = window.matchMedia('(prefers-color-scheme: dark)')

// 'light' | 'dark' | 'system'. The site is light (white) unless the user picks otherwise.
function getInitialTheme() {
  const saved = localStorage.getItem(KEY)
  // Older versions defaulted to 'system' and saved it without the user choosing it,
  // so a saved 'system' from before this change goes back to light once.
  if (!localStorage.getItem(LIGHT_DEFAULT)) {
    localStorage.setItem(LIGHT_DEFAULT, '1')
    if (saved === 'system') return 'light'
  }
  return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'light'
}

function resolve(theme) {
  if (theme === 'system') return media.matches ? 'dark' : 'light'
  return theme
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = resolve(theme)
  localStorage.setItem(KEY, theme)
}

const initial = getInitialTheme()

export const useThemeStore = create((set, get) => ({
  theme: initial, // what the user picked
  resolved: resolve(initial), // what is actually on screen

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
