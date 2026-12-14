// Demo drafts shown in AI Poster, for every group company.
import { groupCompanies } from '../config/companies'
import { demoDraftsFor } from './groupDemo'

const patelInfraDrafts = [
  { company: 'pil', id: 1, title: 'Site safety week — day 3', theme: 'safety', channels: ['instagram', 'linkedin'], text: 'Day 3 of Site Safety Week: our crews ran a full fall-protection drill at Tower B. At Patel Infrastructure, safety comes first on every site.\n\n#SiteSafety #PatelInfra' },
  { company: 'pil', id: 2, title: 'Tower B topping-out ceremony', theme: 'progress', channels: ['linkedin', 'facebook', 'x'], text: 'Tower B has reached its full height! Thank you to every engineer and worker who made this milestone possible, on schedule.\n\n#Milestone #PatelInfra #BuildingIndia' },
  { company: 'pil', id: 3, title: 'Meet the engineers: Bridge team', theme: 'people', channels: ['instagram', 'youtube'], text: 'Meet the team behind the Riverfront Bridge. 14 engineers, 300 days, and one shared goal: a bridge that lasts 100 years.\n\n#OurPeople #PatelInfra' },
  { company: 'pil', id: 4, title: 'Tree plantation drive at Site 4', theme: 'csr', channels: ['linkedin', 'facebook'], text: 'Our team planted 500 saplings around Site 4 this weekend, together with local schools. Building for the community, not just in it.\n\n#CSR #GreenIndia #PatelInfra' },
  { company: 'pil', id: 5, title: 'Monthly progress reel — November', theme: 'progress', channels: ['instagram', 'facebook'], text: 'November in 30 seconds: 3 slabs cast, 2 km of highway laid, and our metro viaduct crossed the halfway mark.\n\n#ProgressReport #PatelInfra' },
  { company: 'pil', id: 6, title: 'Award: Best Infrastructure Project 2026', theme: 'brand', channels: ['linkedin', 'x', 'instagram'], text: 'Proud to receive the Best Infrastructure Project 2026 award for the NH-48 widening. This belongs to our whole team.\n\n#Award #PatelInfra' },
  { company: 'pil', id: 7, title: 'Zero-waste concrete practices', theme: 'sustainability', channels: ['linkedin'], text: 'We now reuse 92% of leftover concrete on our Ahmedabad sites. Small steps, big savings for the planet.\n\n#Sustainability #PatelInfra' },
  { company: 'pil', id: 8, title: 'Drone view: Metro Package 3', theme: 'technology', channels: ['youtube', 'instagram'], text: 'A bird’s-eye view of Metro Package 3, captured by our survey drones this week.\n\n#DroneView #Metro #PatelInfra' },
]

export const sampleDrafts = [
  ...patelInfraDrafts,
  ...groupCompanies.filter((c) => c.id !== 'pil').flatMap((c) => demoDraftsFor(c.id, c.name)),
]
