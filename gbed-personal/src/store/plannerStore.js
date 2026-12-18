import { create } from 'zustand'

const KEY = 'gbed-personal-planner-added'

// Posts added in this browser (for example by "Plan with AI").
function loadAdded() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || []
  } catch {
    return []
  }
}

const save = (added) => localStorage.setItem(KEY, JSON.stringify(added))

// Posts added on top of the demo schedule.
export const usePlannerStore = create((set, get) => ({
  added: loadAdded(),

  addPosts: (posts, company) => {
    const stamp = Date.now()
    const added = [...get().added, ...posts.map((p, i) => ({ ...p, company, id: `ai-${stamp}-${i}`, ai: true }))]
    save(added)
    set({ added })
  },

  // Remove the AI-planned posts of one company
  removeAiPosts: (company) => {
    const added = get().added.filter((p) => (p.company || 'pil') !== company)
    save(added)
    set({ added })
  },
}))

// Another tab changed it: use its version, so saving here doesn't undo it
globalThis.window?.addEventListener('storage', (e) => e.key === KEY && usePlannerStore.setState({ added: loadAdded() }))
