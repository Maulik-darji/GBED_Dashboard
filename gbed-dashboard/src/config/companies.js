// Patel Infra group companies. Pick one in the sidebar to see its data
// (for now: its own competitor list in the AI Researcher).
export const groupCompanies = [
  { id: 'pil', name: 'Patel Infrastructure', short: 'PI', parent: true },
  { id: 'steeltech', name: 'Patel Steeltech', short: 'ST' },
  { id: 'concretech', name: 'Patel Concretech', short: 'CT' },
  { id: 'greentech', name: 'Patel Greentech', short: 'GT' },
  { id: 'roadshield', name: 'Road Shield', short: 'RS' },
  { id: 'solucio', name: 'Solucio Infra', short: 'SI' },
  { id: 'patcon', name: 'Patcon Infra', short: 'PC' },
  { id: 'bridge', name: 'Patel Bridge Nirman', short: 'BN' },
  { id: 'organix', name: 'Patel Organix / Bharat Vedica', short: 'PO' },
  { id: 'foundation', name: 'VG Patel Foundation', short: 'VG' },
]

export const companyById = Object.fromEntries(groupCompanies.map((c) => [c.id, c]))

// Records saved before companies existed belong to Patel Infrastructure.
// Demo media from the Riverfront Bridge project is shown under Patel Bridge Nirman.
export const companyOf = (item) => (item.demo && item.project === 'Riverfront Bridge' ? 'bridge' : item.company || 'pil')

// Rough size of each company's social audience compared with Patel Infrastructure
// (SAMPLE: only used to scale the demo charts so each company looks different).
export const demoScale = { pil: 1, steeltech: 0.35, concretech: 0.5, greentech: 0.25, roadshield: 0.3, solucio: 0.2, patcon: 0.4, bridge: 0.45, organix: 0.3, foundation: 0.6 }
