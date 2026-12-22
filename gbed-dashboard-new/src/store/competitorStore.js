import { create } from 'zustand'
import { DEMO } from '../config/demo'
import { groupCompanies } from '../config/companies'
import { defaultCompetitors } from '../data/competitors'
import { useCompanyStore } from './companyStore'

// Each group company has its own competitor list: { [companyId]: [...] }
const KEY = 'gbed-competitors-by-company'
const OLD_KEY = 'gbed-competitors' // single list from before; becomes Patel Infrastructure's

const EMPTY = []
// Patel Group and Patel Infrastructure start with the top-10 list; other companies start empty,
// or with five of those ten when demo data is on (SAMPLE: a different five each).
const demoLists = Object.fromEntries(groupCompanies.map((c, at) => [c.id, [0, 1, 2, 3, 4].map((n) => defaultCompetitors[(at + n * 3) % defaultCompetitors.length])]))
const defaultFor = (companyId) => (['group', 'pil'].includes(companyId) ? defaultCompetitors : DEMO ? demoLists[companyId] || EMPTY : EMPTY)

export const listFor = (byCompany, companyId) => byCompany[companyId] ?? defaultFor(companyId)

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY))
    if (saved && typeof saved === 'object') return saved
    const old = JSON.parse(localStorage.getItem(OLD_KEY))
    return Array.isArray(old) && old.length ? { pil: old } : {}
  } catch {
    return {}
  }
}

const palette = ['#2563eb', '#7c3aed', '#059669', '#d97706', '#db2777', '#0891b2', '#dc2626', '#65a30d', '#4b5563', '#0ea5e9']
const current = () => useCompanyStore.getState().company

// The competitors the Researcher watches for the selected group company.
export const useCompetitorStore = create((set, get) => ({
  byCompany: load(),

  setList: (list) => {
    const byCompany = { ...get().byCompany, [current()]: list }
    localStorage.setItem(KEY, JSON.stringify(byCompany))
    localStorage.removeItem(OLD_KEY)
    set({ byCompany })
  },

  list: () => listFor(get().byCompany, current()),

  // Add by name. A company we already track keeps its posts; others start empty.
  add: (name, focus = 'Not researched yet') => {
    const list = get().list()
    if (list.some((c) => c.name.toLowerCase() === name.toLowerCase())) return
    const known = defaultCompetitors.find((c) => c.name.toLowerCase() === name.toLowerCase())
    const used = new Set(list.map((c) => c.color))
    // Known, unless it is on the list already under another name
    const competitor = known && !list.some((c) => c.id === known.id) ? known : {
      id: `c-${crypto.randomUUID()}`,
      name,
      focus,
      color: palette.find((p) => !used.has(p)) || palette[list.length % palette.length],
    }
    get().setList([...list, competitor])
  },

  /** false when another company on the list has that name */
  rename: (id, name) => {
    const list = get().list()
    if (list.some((c) => c.id !== id && c.name.toLowerCase() === name.toLowerCase())) return false
    get().setList(list.map((c) => (c.id === id ? { ...c, name } : c)))
    return true
  },
  remove: (id) => get().setList(get().list().filter((c) => c.id !== id)),
  reset: () => {
    const byCompany = { ...get().byCompany }
    delete byCompany[current()]
    localStorage.setItem(KEY, JSON.stringify(byCompany))
    set({ byCompany })
  },
}))

// Another tab changed it: use its version, so saving here doesn't undo it
globalThis.window?.addEventListener('storage', (e) => e.key === KEY && useCompetitorStore.setState({ byCompany: load() }))

// Hook: the competitor list for the company picked in the sidebar
export function useCompetitors() {
  const company = useCompanyStore((s) => s.company)
  return useCompetitorStore((s) => listFor(s.byCompany, company))
}
