// Planner themes, and the SAMPLE posts shown when demo data is on
// (Settings → Demo data). With demo data off, uploadCycle is empty and the
// pages show only real posts (AI-planned ones and anything added here).
import { demoOnly } from '../config/demo'
import { addDays, todayISO } from '../utils/date'
import { demoPostsFor } from './groupDemo'

export const themes = [
  { id: 'safety', name: 'Site safety', color: '#cb8708', description: 'Safety practices, drills and records.' },
  { id: 'progress', name: 'Project progress', color: '#24769f', description: 'Milestones and site updates.' },
  { id: 'people', name: 'Our people', color: '#2f7b53', description: 'Engineers, crews and their stories.' },
  { id: 'csr', name: 'Community & CSR', color: '#c43e27', description: 'Work with local communities.' },
  { id: 'brand', name: 'Brand & awards', color: '#f58220', description: 'Recognition, events and news.' },
  { id: 'sustainability', name: 'Sustainability', color: '#1b8b8b', description: 'Green practices and savings.' },
  { id: 'technology', name: 'Technology', color: '#7b58b5', description: 'Drones, BIM and new methods.' },
]

export const themeById = Object.fromEntries(themes.map((t) => [t.id, t]))

// Dates are relative to today, so the demo always looks current.
const day = (offset) => addDays(todayISO(), offset)
// Optional last value on a row: SENT = a draft already sent to the approver (see Approvals)
const SENT = 'waiting'

// SAMPLE: Patel Infrastructure, about a month back and two weeks ahead.
// [days from today, time, title, theme, channels, status, SENT?]
const rows = [
  [-26, '10:30', 'Monsoon drainage works finished at Site 3', 'progress', ['linkedin', 'instagram'], 'Published'],
  [-21, '18:00', 'Hard hats on: our gate safety check', 'safety', ['instagram'], 'Published'],
  [-16, '11:00', 'Meet Anjali, our planning engineer', 'people', ['linkedin', 'instagram'], 'Published'],
  [-11, '17:30', 'Ring road flyover: deck slab poured', 'progress', ['instagram', 'facebook', 'x'], 'Published'],
  [-7, '12:00', 'LED lighting across our site offices', 'sustainability', ['linkedin'], 'Published'],
  [-3, '19:00', 'Health check-up camp for site workers', 'csr', ['facebook', 'instagram'], 'Published'],
  [-1, '10:00', '3D model review before the next pour', 'technology', ['youtube', 'linkedin'], 'Published'],
  [0, '18:00', 'Toolbox talk: working near live traffic', 'safety', ['instagram', 'linkedin'], 'Scheduled'],
  [2, '11:00', 'Ring road flyover: first span complete', 'progress', ['linkedin', 'facebook', 'x'], 'Draft', SENT],
  [4, '17:00', 'A morning with the survey team', 'people', ['instagram', 'youtube'], 'Scheduled'],
  [7, '10:30', 'Recycled aggregate in our road base', 'sustainability', ['linkedin'], 'Draft', SENT],
  [10, '12:00', 'Thank you, clients and partners: our 2026 recap', 'brand', ['linkedin', 'instagram', 'facebook'], 'Draft'],
  [14, '09:30', 'Drone flyover of the ring road', 'technology', ['youtube', 'instagram'], 'Draft'],
]

const patelInfraPosts = rows.map(([offset, time, title, theme, channels, status, approval], i) => ({
  id: i + 1, company: 'pil', date: day(offset), time, title, theme, channels, status, ...(approval && { approval }),
}))

// Every sample post: Patel Infrastructure above, plus a few for three other
// group companies (groupDemo.js). The rest of the group starts empty.
export const uploadCycle = demoOnly([
  ...patelInfraPosts,
  ...demoPostsFor('bridge', 1000),
  ...demoPostsFor('concretech', 1100),
  ...demoPostsFor('foundation', 1200),
])

export const statuses = ['Draft', 'Scheduled', 'Published']
