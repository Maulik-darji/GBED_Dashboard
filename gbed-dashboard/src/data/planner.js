// Demo themes and upload cycle for the Planner.
import { groupCompanies } from '../config/companies'
import { addDays, todayISO } from '../utils/date'
import { demoPostsFor } from './groupDemo'

export const themes = [
  { id: 'safety', name: 'Site safety', color: '#c98a12', description: 'Safety practices, drills and records.', posts: 18 },
  { id: 'progress', name: 'Project progress', color: '#2f6f8f', description: 'Milestones and site updates.', posts: 34 },
  { id: 'people', name: 'Our people', color: '#3f7255', description: 'Engineers, crews and their stories.', posts: 15 },
  { id: 'csr', name: 'Community & CSR', color: '#b3402c', description: 'Work with local communities.', posts: 9 },
  { id: 'brand', name: 'Brand & awards', color: '#f58220', description: 'Recognition, events and news.', posts: 12 },
  { id: 'sustainability', name: 'Sustainability', color: '#2a8a8a', description: 'Green practices and savings.', posts: 7 },
  { id: 'technology', name: 'Technology', color: '#7a5ea8', description: 'Drones, BIM and new methods.', posts: 10 },
]

export const themeById = Object.fromEntries(themes.map((t) => [t.id, t]))

// Dates are relative to today, so the demo always looks current.
const day = (offset) => addDays(todayISO(), offset)
// Optional last value on a row: SENT = a draft already sent to the approver (see Approvals)
const SENT = 'waiting'

// [days from today, time, title, theme, channels, status, SENT?]
const rows = [
  [-14, '10:00', 'Foundation work begins at Metro Package 3', 'progress', ['linkedin', 'instagram'], 'Published'],
  [-13, '18:00', 'Toolbox talk: working at height', 'safety', ['instagram'], 'Published'],
  [-12, '11:00', 'Engineers’ Day wishes', 'people', ['linkedin', 'facebook', 'instagram'], 'Published'],
  [-11, '09:30', 'Solar panels installed at site office', 'sustainability', ['linkedin'], 'Published'],
  [-10, '17:00', 'NH-48 widening: 20 km complete', 'progress', ['x', 'linkedin', 'facebook'], 'Published'],
  [-9, '12:00', 'BIM model walkthrough of Tower B', 'technology', ['youtube', 'linkedin'], 'Published'],
  [-8, '19:00', 'Blood donation camp at head office', 'csr', ['facebook', 'instagram'], 'Published'],
  [-7, '10:30', 'Crane safety inspection checklist', 'safety', ['linkedin', 'instagram'], 'Published'],
  [-6, '16:00', 'Riverfront Bridge: first arch in place', 'progress', ['instagram', 'youtube', 'x'], 'Published'],
  [-5, '11:30', 'Women in engineering — Priya’s story', 'people', ['linkedin', 'instagram'], 'Published'],
  [-4, '18:30', 'Rainwater harvesting at Site 2', 'sustainability', ['instagram', 'facebook'], 'Published'],
  [-3, '10:00', 'Site 2 foundation work complete', 'progress', ['instagram'], 'Published'],
  [-2, '13:00', 'ISO 45001 certification renewed', 'brand', ['linkedin', 'x'], 'Published'],
  [-1, '19:00', 'Highway stretch time-lapse', 'progress', ['youtube'], 'Published'],
  [0, '09:00', 'Good morning from Metro Package 3', 'progress', ['instagram'], 'Published'],
  [0, '18:00', 'Site safety week — day 3 highlights', 'safety', ['instagram', 'linkedin'], 'Scheduled'],
  [1, '11:00', 'Tower B topping-out ceremony', 'progress', ['linkedin', 'facebook', 'x'], 'Draft', SENT],
  [1, '17:00', 'Safety week — day 4: fire drill', 'safety', ['instagram', 'facebook'], 'Scheduled'],
  [2, '10:00', 'Meet the engineers: Bridge team', 'people', ['instagram', 'youtube'], 'Scheduled'],
  [3, '12:30', 'Drone view: Metro Package 3', 'technology', ['youtube', 'instagram'], 'Draft', SENT],
  [4, '17:30', 'Monthly project progress reel', 'progress', ['instagram', 'facebook'], 'Draft'],
  [5, '11:00', 'Safety week wrap-up: 0 incidents', 'safety', ['linkedin', 'x'], 'Draft'],
  [6, '09:00', 'Tree plantation drive at Site 4', 'csr', ['linkedin', 'facebook'], 'Draft'],
  [7, '16:00', 'Zero-waste concrete practices', 'sustainability', ['linkedin'], 'Draft', SENT],
  [8, '12:00', 'Award: Best Infrastructure Project 2026', 'brand', ['linkedin', 'x', 'instagram'], 'Draft', SENT],
  [9, '18:00', 'Reel: a day as a site engineer', 'people', ['instagram', 'youtube'], 'Draft'],
  [10, '16:00', 'Fall-protection checklist explained', 'safety', ['youtube', 'linkedin'], 'Scheduled'],
  [11, '10:00', 'Riverfront Bridge: second arch', 'progress', ['instagram', 'x'], 'Draft'],
  [12, '11:30', 'How we use BIM to avoid rework', 'technology', ['linkedin'], 'Draft'],
  [13, '17:00', 'School building handed over in Kheda', 'csr', ['facebook', 'linkedin', 'instagram'], 'Scheduled'],
  [14, '12:00', 'Graduate engineer hiring drive', 'people', ['linkedin'], 'Draft'],
  [16, '10:00', 'Year in review: 2026', 'brand', ['linkedin', 'instagram', 'facebook', 'youtube', 'x'], 'Draft'],
  [18, '18:00', 'Water savings across our sites', 'sustainability', ['instagram', 'linkedin'], 'Draft'],
  [20, '11:00', 'New Year greetings from the team', 'brand', ['instagram', 'facebook', 'linkedin'], 'Draft'],
  [21, '09:30', 'Metro Package 3: viaduct 60% done', 'progress', ['linkedin', 'x'], 'Draft'],
]

// Older history (8 weeks back) so Home has realistic totals: a post about
// every other day.
const pastTitles = [
  ['Site 1 handover to client', 'progress', ['linkedin', 'x']],
  ['Monsoon readiness on our sites', 'safety', ['instagram', 'linkedin']],
  ['Our survey team at work', 'people', ['instagram']],
  ['Pile foundation: how it works', 'technology', ['youtube', 'linkedin']],
  ['Diwali celebrations at site', 'people', ['instagram', 'facebook']],
  ['Water tanker drive for nearby village', 'csr', ['facebook']],
  ['Tower A façade complete', 'progress', ['instagram', 'linkedin']],
  ['Cleanest site award, October', 'brand', ['linkedin']],
  ['Recycled steel on Metro Package 3', 'sustainability', ['linkedin', 'instagram']],
  ['Night shift safety routine', 'safety', ['instagram']],
  ['Bridge pier casting time-lapse', 'technology', ['youtube']],
  ['Apprentice engineers graduate', 'people', ['linkedin']],
  ['Road stretch opened to traffic', 'progress', ['x', 'facebook', 'linkedin']],
  ['Health check-up camp for workers', 'csr', ['facebook', 'instagram']],
  ['Client visit to Tower B', 'brand', ['linkedin']],
  ['Dust control with water sprinklers', 'sustainability', ['instagram']],
  ['First slab at the water plant', 'progress', ['instagram', 'linkedin']],
  ['Helmet check at the gate', 'safety', ['instagram', 'x']],
  ['Meet our quality team', 'people', ['linkedin']],
  ['Drone survey of NH-48', 'technology', ['youtube', 'instagram']],
  ['Annual safety audit passed', 'safety', ['linkedin']],
]
const history = pastTitles.map(([title, theme, channels], i) => [
  -56 + i * 2, ['10:00', '11:30', '17:00', '18:30'][i % 4], title, theme, channels, 'Published',
])

const patelInfraPosts = [...history, ...rows].map(([offset, time, title, theme, channels, status, approval], i) => ({
  id: i + 1, company: 'pil', date: day(offset), time, title, theme, channels, status, ...(approval && { approval }),
}))

// Every group company's posts. Patel Infrastructure has the detailed set above;
// the others get a smaller sample set from groupDemo.js.
export const uploadCycle = [
  ...patelInfraPosts,
  ...groupCompanies.filter((c) => c.id !== 'pil').flatMap((c, i) => demoPostsFor(c.id, 1000 + i * 100)),
]

export const statuses = ['Draft', 'Scheduled', 'Published']
