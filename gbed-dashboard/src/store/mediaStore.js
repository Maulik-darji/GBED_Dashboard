import { create } from 'zustand'
import { demoMedia } from '../data/demoMedia'
import { categoriseMedia } from '../services/categorise'
import { mediaDb } from '../services/mediaDb'

// Turn a saved record into what the page shows (adds a viewable URL).
const withUrl = (r) => ({ ...r, url: URL.createObjectURL(r.blob) })

const SEEDED = 'gbed-media-demo-loaded'
let loading = null

// Load the demo images from /public/demo-media into the browser store (once).
async function seedDemo() {
  const records = []
  for (const d of demoMedia) {
    const res = await fetch(`${import.meta.env.BASE_URL}demo-media/${d.file}`)
    if (!res.ok) continue
    const blob = await res.blob()
    const file = new File([blob], d.file.replace('.svg', '.jpg'), { type: 'image/svg+xml' })
    const url = URL.createObjectURL(file)
    const ai = await categoriseMedia({ file, url, details: d })
    URL.revokeObjectURL(url)
    const uploaded = new Date(Date.now() - d.daysAgo * 86400000 - Math.random() * 36e6)
    const record = {
      id: crypto.randomUUID(),
      name: file.name,
      kind: 'image',
      mime: file.type,
      bytes: Math.round(1.2e6 + Math.random() * 3e6), // pretend camera-size files
      blob: file,
      project: d.project,
      area: d.area,
      work: d.work,
      topic: d.topic,
      company: d.project === 'Riverfront Bridge' ? 'bridge' : 'pil', // demo bridge photos belong to Patel Bridge Nirman
      ...ai,
      category: d.category, // demo files use a hand-picked category
      confidence: 0.75 + Math.random() * 0.2,
      uploadedBy: d.uploadedBy,
      uploadedAt: uploaded.toISOString(),
      demo: true,
    }
    await mediaDb.put(record)
    records.push(record)
  }
  localStorage.setItem(SEEDED, '1')
  return records
}

export const useMediaStore = create((set, get) => ({
  items: [],
  loaded: false,
  working: 0, // files still being categorised

  // Safe to call many times: only the first call reads (and seeds) the store.
  load: () => {
    loading ||= (async () => {
      let records = await mediaDb.all()
      if (!records.length && !localStorage.getItem(SEEDED)) records = await seedDemo()
      records.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))
      set({ items: records.map(withUrl), loaded: true })
    })()
    return loading
  },

  // details = { project, area, work, topic } from the upload form
  upload: async (files, details, user, company) => {
    set((s) => ({ working: s.working + files.length }))
    for (const file of files) {
      const url = URL.createObjectURL(file)
      const ai = await categoriseMedia({ file, url, details })
      const record = {
        id: crypto.randomUUID(),
        name: file.name,
        kind: file.type.startsWith('video/') ? 'video' : 'image',
        mime: file.type,
        bytes: file.size,
        blob: file,
        ...details,
        ...ai,
        company,
        uploadedBy: user.name,
        uploadedAt: new Date().toISOString(),
      }
      await mediaDb.put(record)
      set((s) => ({ items: [{ ...record, url }, ...s.items], working: s.working - 1 }))
    }
  },

  // Let people fix the AI's choice
  update: async (id, changes) => {
    const item = get().items.find((i) => i.id === id)
    if (!item) return
    const { url, ...record } = { ...item, ...changes }
    await mediaDb.put(record)
    set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...record, url } : i)) }))
  },

  // Remove demo files; pass `only` to limit it (e.g. to one company's files)
  removeDemo: async (only = () => true) => {
    const demo = get().items.filter((i) => i.demo && only(i))
    const gone = new Set(demo.map((i) => i.id))
    for (const item of demo) {
      await mediaDb.remove(item.id)
      URL.revokeObjectURL(item.url)
    }
    set((s) => ({ items: s.items.filter((i) => !gone.has(i.id)) }))
  },

  remove: async (id) => {
    const item = get().items.find((i) => i.id === id)
    await mediaDb.remove(id)
    if (item) URL.revokeObjectURL(item.url)
    set((s) => ({ items: s.items.filter((i) => i.id !== id) }))
  },
}))
