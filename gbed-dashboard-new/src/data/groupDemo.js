// SAMPLE posts and drafts for three group companies other than Patel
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
}

const channelsFor = {
  progress: ['instagram', 'linkedin'], safety: ['linkedin', 'instagram'], people: ['linkedin', 'instagram'],
  csr: ['facebook', 'instagram'], brand: ['linkedin', 'x'], sustainability: ['linkedin', 'instagram'], technology: ['youtube', 'linkedin'],
}
const offsets = [-18, -6, 3, 9]
const times = ['11:00', '17:30', '10:00', '18:00']

export function demoPostsFor(companyId, idStart) {
  return (ideas[companyId] || []).map(([title, theme], i) => {
    const offset = offsets[i]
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
