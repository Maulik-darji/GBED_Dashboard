// SAMPLE posts and drafts for every group company other than Patel
// Infrastructure, shown only when demo data is on (planner.js and drafts.js
// decide that). Titles are made up; replace with real content.

import { addDays, todayISO } from '../utils/date'

const day = (offset) => addDays(todayISO(), offset)

// [title, theme] post ideas: two already out, two coming up
const ideas = {
  bridge: [
    ['Pier caps cast on the canal bridge', 'progress'],
    ['Rope access team: how we inspect bearings', 'safety'],
    ['Segment launching gantry arrives on site', 'technology'],
    ['Meet the crew working the night shift', 'people'],
  ],
  concretech: [
    ['Precast drain units ready for dispatch', 'progress'],
    ['Inside our concrete testing lab', 'technology'],
    ['Washing water reused at the batching plant', 'sustainability'],
    ['Forklift safety refresher for the yard team', 'safety'],
  ],
  foundation: [
    ['Library corner opened at a village school', 'csr'],
    ['Eye check-up camp for families near our sites', 'csr'],
    ['Volunteers who made this month count', 'people'],
    ['Saplings planted with local students', 'sustainability'],
  ],
  group: [
    ['Ten companies, one safety promise', 'safety'],
    ['Group leadership visits the ring road site', 'brand'],
    ['Women engineers across the Patel Group', 'people'],
    ['Our group sustainability goals for next year', 'sustainability'],
  ],
  steeltech: [
    ['Girder fabrication finished for the canal bridge', 'progress'],
    ['How we test every weld', 'technology'],
    ['Crane signals refresher in the fabrication shop', 'safety'],
    ['Meet our senior welding team', 'people'],
  ],
  greentech: [
    ['Rooftop solar switched on at the workshop', 'sustainability'],
    ['Rainwater pits ready before the monsoon', 'progress'],
    ['Saplings for the housing society next door', 'csr'],
    ['How our green team plans a site', 'technology'],
  ],
  roadshield: [
    ['Crash barriers installed on the service road', 'progress'],
    ['Night visibility test of our road signs', 'technology'],
    ['Why cone spacing matters', 'safety'],
    ['A day with the road marking crew', 'people'],
  ],
  solucio: [
    ['New dashboard for site teams goes live', 'technology'],
    ['Welcoming our new design engineers', 'people'],
    ['Drawing reviews now take half the paper', 'sustainability'],
    ['What we learned from our first client workshop', 'brand'],
  ],
  patcon: [
    ['Drain works completed at the depot', 'progress'],
    ['Helmet check every morning at the gate', 'safety'],
    ['Our paving crew in the early hours', 'people'],
    ['New paver joins the fleet', 'technology'],
  ],
  organix: [
    ['From farm to pack: how we sort our produce', 'progress'],
    ['Farmers’ meet on natural composting', 'csr'],
    ['Composting cuts our kitchen waste', 'sustainability'],
    ['Meet the women of our packing unit', 'people'],
  ],
}

const channelsFor = {
  progress: ['instagram', 'linkedin'], safety: ['linkedin', 'instagram'], people: ['linkedin', 'instagram'],
  csr: ['facebook', 'instagram'], brand: ['linkedin', 'x'], sustainability: ['linkedin', 'instagram'], technology: ['youtube', 'linkedin'],
}
const offsets = [-18, -6, 3, 9]
const times = ['11:00', '17:30', '10:00', '18:00']
// Days moved per company, so their calendars differ
const shift = { group: 1, steeltech: -1, greentech: 2, roadshield: -2, solucio: 3, patcon: 1, organix: -1 }

/** Every company with sample posts here. */
export const demoCompanies = Object.keys(ideas)

export function demoPostsFor(companyId, idStart) {
  return (ideas[companyId] || []).map(([title, theme], i) => {
    const offset = offsets[i] + (shift[companyId] || 0)
    const status = offset < 0 ? 'Published' : i === 2 ? 'Scheduled' : 'Draft'
    return {
      id: idStart + i, company: companyId, date: day(offset), time: times[i], title, theme, channels: channelsFor[theme], status,
      ...(i === 3 && { approval: 'waiting' }), // one draft already sent for approval
    }
  })
}

export function demoDraftsFor(companyId, companyName) {
  return (ideas[companyId] || []).slice(2, 3).map(([title, theme], i) => ({
    id: `${companyId}-d${i}`,
    company: companyId,
    title,
    theme,
    channels: channelsFor[theme],
    text: `${title}. A quick look at what our ${companyName} team is working on this week.`,
  }))
}
