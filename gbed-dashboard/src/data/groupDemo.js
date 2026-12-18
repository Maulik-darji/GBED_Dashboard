// SAMPLE demo data for the Patel group companies other than Patel Infrastructure
// (which has its own, larger demo set in planner.js, drafts.js and audits.js).
// Titles are guesses based on each company's name; replace with real content.

import { addDays, todayISO } from '../utils/date'

const day = (offset) => addDays(todayISO(), offset)

// [title, theme] post ideas for each company
const ideas = {
  steeltech: [
    ['Fabrication yard: girders ready for dispatch', 'progress'], ['Welding quality checks explained', 'technology'],
    ['Meet our fabrication team', 'people'], ['PPE drill at the steel yard', 'safety'],
    ['Steel offcuts recycled this month', 'sustainability'], ['Heavy lift: girder dispatch by trailer', 'progress'],
    ['Certified welders complete training', 'people'], ['Plant visit by client engineers', 'brand'],
  ],
  concretech: [
    ['Ready-mix trucks on the move at dawn', 'progress'], ['Cube test day at our lab', 'technology'],
    ['Precast segments stacked for the metro', 'progress'], ['Batching plant safety walk', 'safety'],
    ['Fly ash in our mixes: less cement, same strength', 'sustainability'], ['Lab technicians at work', 'people'],
    ['New batching plant commissioned', 'brand'], ['Water recycling at the plant', 'sustainability'],
  ],
  greentech: [
    ['Solar panels installed at site offices', 'sustainability'], ['Tree plantation along the new highway', 'csr'],
    ['How much CO₂ we saved this quarter', 'sustainability'], ['Meet the green team', 'people'],
    ['EV charging at our yard', 'technology'], ['Rainwater harvesting pits completed', 'sustainability'],
    ['World Environment Day drive', 'csr'], ['Safety on rooftop solar work', 'safety'],
  ],
  roadshield: [
    ['Crash barriers installed on the highway', 'progress'], ['Road safety week awareness drive', 'safety'],
    ['Reflective signage: why it matters at night', 'safety'], ['Inside our barrier production line', 'technology'],
    ['Meet the installation crew', 'people'], ['Road safety talk at a local school', 'csr'],
    ['Lane marking in progress', 'progress'], ['Quality testing of guard rails', 'technology'],
  ],
  solucio: [
    ['Survey team on a new corridor', 'progress'], ['Drone survey: 20 km mapped in a day', 'technology'],
    ['BIM coordination meeting', 'technology'], ['Our design engineers', 'people'],
    ['The safety audit checklist we use', 'safety'], ['Project handover to client', 'brand'],
    ['Lessons from our latest project report', 'brand'], ['Internship programme for civil students', 'people'],
  ],
  patcon: [
    ['Site update: foundation complete', 'progress'], ['Toolbox talk before the slab pour', 'safety'],
    ['Meet our site supervisors', 'people'], ['Monthly progress reel', 'progress'],
    ['Machinery fleet check', 'technology'], ['Labour welfare camp visit', 'csr'],
    ['Milestone: structure topped out', 'brand'], ['Dust control on city sites', 'sustainability'],
  ],
  bridge: [
    ['Girder launch over the river', 'progress'], ['Pier casting time-lapse', 'technology'],
    ['Working at height on bridge decks', 'safety'], ['Meet the bridge engineers', 'people'],
    ['Load test completed', 'brand'], ['Bearing installation explained', 'technology'],
    ['Bridge opened to traffic', 'brand'], ['River bank protection works', 'sustainability'],
  ],
  organix: [
    ['From farm to pack: our organic produce', 'brand'], ['Meet our partner farmers', 'people'],
    ['New launch in the Bharat Vedica range', 'brand'], ['Natural farming practices we follow', 'sustainability'],
    ['Quality check at the packing unit', 'technology'], ['Healthy recipe of the week', 'brand'],
    ['Farmer training camp', 'csr'], ['Hygiene at our processing unit', 'safety'],
  ],
  foundation: [
    ['Free health camp in the village', 'csr'], ['Scholarships for engineering students', 'csr'],
    ['School building handed over', 'csr'], ['Volunteers of the month', 'people'],
    ['Clean water project update', 'csr'], ['Women self-help group training', 'csr'],
    ['Tree plantation with students', 'sustainability'], ['Our year in impact', 'brand'],
  ],
}

const channelsFor = {
  progress: ['instagram', 'linkedin'], safety: ['linkedin', 'instagram'], people: ['linkedin', 'instagram'],
  csr: ['facebook', 'instagram'], brand: ['linkedin', 'x'], sustainability: ['linkedin', 'instagram'], technology: ['youtube', 'linkedin'],
}
const times = ['10:00', '11:30', '17:00', '18:30', '09:30', '13:00']
// 'Sent' = a draft already sent to the approver
const upcomingStatus = ['Scheduled', 'Sent', 'Scheduled', 'Draft', 'Sent', 'Draft']

// About 18 posts per company: 6 weeks of history and 3 weeks ahead.
export function demoPostsFor(companyId, idStart) {
  const list = ideas[companyId] || []
  const offsets = [-42, -38, -35, -31, -28, -24, -21, -17, -14, -10, -7, -4, -2, 0, 2, 5, 9, 14, 19]
  return offsets.map((offset, i) => {
    const [title, theme] = list[i % list.length]
    const planned = offset < 0 ? 'Published' : upcomingStatus[i % upcomingStatus.length]
    return {
      id: idStart + i, company: companyId, date: day(offset), time: times[i % times.length],
      title: i >= list.length ? `${title} (part ${Math.floor(i / list.length) + 1})` : title, theme, channels: channelsFor[theme],
      status: planned === 'Sent' ? 'Draft' : planned,
      ...(planned === 'Sent' && { approval: 'waiting' }),
    }
  })
}

export function demoDraftsFor(companyId, companyName) {
  return (ideas[companyId] || []).slice(0, 3).map(([title, theme], i) => ({
    id: `${companyId}-d${i}`,
    company: companyId,
    title,
    theme,
    channels: channelsFor[theme],
    text: `${title}. A quick look at the work our ${companyName} team is doing this week. #PatelGroup #${companyName.replace(/[^A-Za-z]/g, '')}`,
  }))
}

export const groupIdeas = ideas
