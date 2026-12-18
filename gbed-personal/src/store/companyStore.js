import { create } from 'zustand'
import { groupCompanies } from '../config/companies'

const KEY = 'gbed-personal-company'

function load() {
  const saved = localStorage.getItem(KEY)
  return groupCompanies.some((c) => c.id === saved) ? saved : 'pil'
}

// Which Patel group company the dashboard is showing.
export const useCompanyStore = create((set) => ({
  company: load(),
  setCompany: (id) => {
    localStorage.setItem(KEY, id)
    set({ company: id })
  },
}))
