// Patel Infra group companies. Pick one in the sidebar to see its data.
//   name   full legal name, shown in the company selector and page titles
//   brand  everyday name without "Pvt. Ltd.", for post text and tight spaces
//   short  the company code shown in badges
// Keep this order: demo post ids are numbered by position (see data/planner.js).
// The selector's display order is `menuOrder` below.
export const groupCompanies = [
  { id: 'pil', name: 'Patel Infrastructure Ltd.', brand: 'Patel Infrastructure', short: 'PIL', parent: true },
  { id: 'steeltech', name: 'Patel Steeltech Pvt. Ltd.', brand: 'Patel Steeltech', short: 'PSPL' },
  { id: 'concretech', name: 'Patel Concretech Pvt. Ltd.', brand: 'Patel Concretech', short: 'PCPL' },
  { id: 'greentech', name: 'Patel Greentech Pvt. Ltd.', brand: 'Patel Greentech', short: 'PGPL' },
  { id: 'roadshield', name: 'Roadshield Pvt. Ltd.', brand: 'Roadshield', short: 'RSPL' },
  { id: 'solucio', name: 'Solucio Infra Solutions', brand: 'Solucio Infra', short: 'SIS' },
  { id: 'patcon', name: 'Patcon Infra', brand: 'Patcon Infra', short: 'PATCON' },
  { id: 'bridge', name: 'Patel Bridge Nirman', brand: 'Patel Bridge Nirman', short: 'PBN' },
  { id: 'organix', name: 'Patel Organix Pvt. Ltd. (Bharat Vedica)', brand: 'Patel Organix', short: 'POPL' },
  { id: 'foundation', name: 'VG Patel Foundation', brand: 'VG Patel Foundation', short: 'VGPF' },
]

// Order of the company selector in the sidebar
const menuOrder = ['pil', 'organix', 'steeltech', 'concretech', 'greentech', 'roadshield', 'solucio', 'patcon', 'bridge', 'foundation']

export const companyById = Object.fromEntries(groupCompanies.map((c) => [c.id, c]))
export const menuCompanies = menuOrder.map((id) => companyById[id])

// Records saved before companies existed belong to Patel Infrastructure.
// Demo media from the Riverfront Bridge project is shown under Patel Bridge Nirman.
export const companyOf = (item) => (item.demo && item.project === 'Riverfront Bridge' ? 'bridge' : item.company || 'pil')

// Rough size of each company's social audience compared with Patel Infrastructure
// (SAMPLE: only used to scale the demo charts so each company looks different).
export const demoScale = { pil: 1, steeltech: 0.35, concretech: 0.5, greentech: 0.25, roadshield: 0.3, solucio: 0.2, patcon: 0.4, bridge: 0.45, organix: 0.3, foundation: 0.6 }
