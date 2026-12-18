// SAMPLE files for Media Collector, loaded only with demo data on
// (Settings → Demo data). The images live in /public/demo-media. Turning demo
// data off removes them again; your own uploads are never touched.

// [file, project, area, what was built, topic, category, uploaded by, days ago]
const rows = [
  ['tower-b-slab-casting.svg', 'Ring Road Flyover', 'Ahmedabad, SP Ring Road', 'Deck slab pour', 'Monthly progress', 'progress', 'GBED Team Member', 1],
  ['excavator-at-work.svg', 'Site 3 Drainage', 'Site 3', 'Earthwork', 'Machinery fleet', 'machinery', 'GBED Team Member', 2],
  ['highway-night-work-cones.svg', 'Ring Road Flyover', 'Service road', 'Night work near traffic', 'Site safety', 'safety', 'GBED Team Member', 3],
  ['riverfront-bridge-arches.svg', 'Riverfront Bridge', 'Canal crossing', 'Pier caps', 'Monthly progress', 'structures', 'GBED Team Member', 5],
  ['drone-aerial-highway.svg', 'Ring Road Flyover', 'Full stretch', 'Route survey', 'Drone & time-lapse', 'aerial', 'GBED Team Member', 6],
  ['site-engineer-portrait.svg', 'Ring Road Flyover', 'Site office', 'Engineer profile', 'Our people', 'people', 'GBED Team Member', 9],
  ['tree-plantation-csr.svg', 'Corporate', 'Village school', 'Sapling planting', 'Community & CSR', 'events', 'GBED Team Member', 12],
  ['solar-panels-site-office.svg', 'Corporate', 'Site office', 'LED and solar fit-out', 'Sustainability', 'other', 'GBED Team Member', 14],
]

export const demoMedia = rows.map(([file, project, area, work, topic, category, uploadedBy, daysAgo]) => ({
  file, project, area, work, topic, category, uploadedBy, daysAgo,
}))
