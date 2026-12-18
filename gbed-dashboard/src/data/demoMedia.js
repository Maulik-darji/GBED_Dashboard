// Demo files for Media Collector. The images live in /public/demo-media.
// They are loaded once, the first time someone opens Media Collector,
// and can be removed with the "Remove demo files" button.

// [file, project, area, what was built, topic, category, uploaded by, days ago]
const rows = [
  ['tower-crane-lifting-steel.svg', 'Tower B', 'Ahmedabad, SG Highway', 'Steel lifting', 'Monthly progress', 'machinery', 'Arjun Desai', 1],
  ['tower-b-slab-casting.svg', 'Tower B', 'Ahmedabad, SG Highway', '7th floor slab casting', 'Monthly progress', 'progress', 'Arjun Desai', 2],
  ['tower-b-topping-out.svg', 'Tower B', 'Ahmedabad, SG Highway', 'Topping out', 'Milestones', 'events', 'Priya Shah', 3],
  ['foundation-excavation-site2.svg', 'Sabarmati Water Plant', 'Site 2', 'Foundation excavation', 'Monthly progress', 'progress', 'Arjun Desai', 4],
  ['excavator-at-work.svg', 'Sabarmati Water Plant', 'Site 2', 'Earthwork', 'Machinery fleet', 'machinery', 'Arjun Desai', 4],
  ['jcb-machinery-yard.svg', 'NH-48 Widening', 'Vadodara yard', 'Equipment yard', 'Machinery fleet', 'machinery', 'Vikram Rao', 5],
  ['riverfront-bridge-arches.svg', 'Riverfront Bridge', 'Ahmedabad riverfront', 'Arch erection', 'Monthly progress', 'structures', 'Neha Patel', 6],
  ['riverfront-bridge-deck-progress.svg', 'Riverfront Bridge', 'Ahmedabad riverfront', 'Deck girders', 'Monthly progress', 'progress', 'Neha Patel', 7],
  ['nh48-highway-widening.svg', 'NH-48 Widening', 'Km 112–118', 'Six-lane widening', 'Milestones', 'structures', 'Vikram Rao', 8],
  ['highway-night-work-cones.svg', 'NH-48 Widening', 'Km 118', 'Night resurfacing', 'Site safety', 'safety', 'Vikram Rao', 9],
  ['metro-viaduct-package3.svg', 'Metro Package 3', 'Gandhinagar corridor', 'Viaduct spans', 'Monthly progress', 'structures', 'Priya Shah', 10],
  ['metro-viaduct-evening.svg', 'Metro Package 3', 'Gandhinagar corridor', 'Viaduct spans', 'Drone & time-lapse', 'structures', 'Priya Shah', 11],
  ['drone-aerial-site-overview.svg', 'Sabarmati Water Plant', 'Full site', 'Site overview', 'Drone & time-lapse', 'aerial', 'Arjun Desai', 12],
  ['drone-aerial-highway.svg', 'NH-48 Widening', 'Km 100–120', 'Route survey', 'Drone & time-lapse', 'aerial', 'Arjun Desai', 13],
  ['safety-helmet-ppe.svg', 'Tower B', 'Ahmedabad, SG Highway', 'PPE check', 'Site safety', 'safety', 'Rahul Mehta', 14],
  ['safety-drill-team.svg', 'Tower B', 'Ahmedabad, SG Highway', 'Safety drill', 'Safety week', 'safety', 'Rahul Mehta', 15],
  ['fire-drill-site-safety.svg', 'Metro Package 3', 'Casting yard', 'Fire drill', 'Safety week', 'safety', 'Rahul Mehta', 16],
  ['engineering-team-portrait.svg', 'Riverfront Bridge', 'Ahmedabad riverfront', 'Team portrait', 'Our people', 'people', 'Kavya Joshi', 18],
  ['site-engineer-portrait.svg', 'Tower B', 'Ahmedabad, SG Highway', 'Engineer profile', 'Our people', 'people', 'Kavya Joshi', 19],
  ['crew-group-photo.svg', 'Metro Package 3', 'Gandhinagar corridor', 'Crew photo', 'Our people', 'people', 'Kavya Joshi', 20],
  ['award-ceremony-event.svg', 'Corporate', 'Head office', 'Award night', 'Brand & awards', 'events', 'Priya Shah', 22],
  ['inauguration-ceremony.svg', 'Sabarmati Water Plant', 'Main gate', 'Inauguration', 'Brand & awards', 'events', 'Priya Shah', 24],
  ['tree-plantation-csr.svg', 'Corporate', 'Site 4, Kheda', 'Tree plantation', 'Community & CSR', 'events', 'Neha Patel', 26],
  ['solar-panels-site-office.svg', 'Corporate', 'Site office', 'Solar installation', 'Sustainability', 'other', 'Neha Patel', 28],
]

export const demoMedia = rows.map(([file, project, area, work, topic, category, uploadedBy, daysAgo]) => ({
  file, project, area, work, topic, category, uploadedBy, daysAgo,
}))
