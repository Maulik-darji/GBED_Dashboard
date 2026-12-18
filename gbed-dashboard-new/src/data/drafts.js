// SAMPLE drafts shown in AI Poster when demo data is on (Settings → Demo data).
import { companyById } from '../config/companies'
import { demoOnly } from '../config/demo'
import { demoDraftsFor } from './groupDemo'

const patelInfraDrafts = [
  { company: 'pil', id: 1, title: 'Toolbox talk: working near live traffic', theme: 'safety', channels: ['instagram', 'linkedin'], text: 'Before every shift on the ring road, our crews go over one simple rule: the traffic side is never your side. Barriers, cones and a spotter come first.\n\n#SiteSafety #PatelInfra' },
  { company: 'pil', id: 2, title: 'Ring road flyover: first span complete', theme: 'progress', channels: ['linkedin', 'facebook', 'x'], text: 'The first span of the ring road flyover is in place. Thank you to the engineers and crews who worked through the season to get here.\n\n#Milestone #PatelInfra' },
  { company: 'pil', id: 3, title: 'A morning with the survey team', theme: 'people', channels: ['instagram', 'youtube'], text: 'Before the first machine moves, our survey team has already walked the line. Here is what their morning looks like.\n\n#OurPeople #PatelInfra' },
  { company: 'pil', id: 4, title: 'Recycled aggregate in our road base', theme: 'sustainability', channels: ['linkedin'], text: 'Crushed concrete from old structures is going back into the base layers of our roads, which means fewer trucks of new stone.\n\n#Sustainability #PatelInfra' },
]

export const sampleDrafts = demoOnly([
  ...patelInfraDrafts,
  ...['bridge', 'concretech', 'foundation'].flatMap((id) => demoDraftsFor(id, companyById[id]?.brand || companyById[id]?.name || id)),
])
