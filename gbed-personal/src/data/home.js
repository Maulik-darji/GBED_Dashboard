// Layout and SAMPLE weekly charts for the Audit overview. The counts come from
// services/homeStats.js; the small charts here show only with demo data on.

import { DEMO, demoOnly } from '../config/demo'

const weeks = ['12 Oct', '19 Oct', '26 Oct', '2 Nov', '9 Nov', '16 Nov', '23 Nov', '30 Nov', 'This week']

export const homeData = {
  audit: {
    kpis: [
      { label: 'Open findings', value: 7, tone: 'danger', pct: '17%', note: 'Oldest is 9 days old.', sub: 'opened, last 8 weeks', trend: demoOnly([2, 1, 3, 2, 4, 3, 5, 7]) },
      { label: 'Due this week', value: 4, tone: 'warn', pct: '10%', note: 'Send a reminder now.', sub: 'due each day, next 7 days', trend: demoOnly([0, 1, 0, 1, 0, 1, 1, 0]) },
      { label: 'Passed', value: 35, tone: 'good', pct: '83%', note: 'Cleared on first check.', sub: 'passed, by week', trend: demoOnly([3, 4, 4, 5, 4, 5, 5, 5]) },
      { label: 'Closed', value: 19, tone: 'info', pct: '45%', note: 'Fixed and verified.', sub: 'closed, by week', trend: demoOnly([1, 2, 2, 3, 2, 3, 3, 3]) },
    ],
    breakdown: {
      title: 'Findings by severity',
      total: 26,
      totalLabel: 'findings this cycle',
      items: [
        { label: 'Critical', value: 2, tone: 'danger' },
        { label: 'High', value: 5, tone: 'warn' },
        { label: 'Medium', value: 8, tone: 'info' },
        { label: 'Low', value: 11, tone: 'good' },
      ],
    },
    trend: {
      title: 'Findings every week',
      summary: DEMO ? '5 new findings this week' : 'No findings yet',
      delta: DEMO ? '2 more than last week' : '',
      deltaTone: 'danger', // more findings is bad news
      series: [
        { key: 'opened', label: 'Opened', tone: 'brand' },
        { key: 'open', label: 'Still open', tone: 'danger' },
        { key: 'closed', label: 'Closed', tone: 'good' },
      ],
      data: weeks.map((week, i) => ({
        week,
        opened: DEMO ? [2, 3, 1, 4, 2, 3, 4, 3, 5][i] : 0,
        open: DEMO ? [1, 2, 2, 3, 3, 4, 5, 6, 7][i] : 0,
        closed: DEMO ? [1, 1, 2, 2, 2, 2, 3, 2, 3][i] : 0,
      })),
    },
    upcoming: {
      title: 'Audits coming up',
      items: [
        { title: 'Fire safety re-check — Tower B', meta: 'Today · Site audit', badge: 'Critical' },
        { title: 'Vendor invoice compliance', meta: 'Fri · Finance audit', badge: 'High' },
        { title: 'Machinery maintenance logs', meta: 'Mon · Plant audit' },
        { title: 'Quarterly document control review', meta: 'Next week · QA audit' },
        { title: 'Scaffolding inspection — Metro Package 3', meta: 'Next week · Site audit', badge: 'Medium' },
        { title: 'Labour welfare and wage records', meta: 'In 2 weeks · HR audit', badge: 'Low' },
      ],
    },
    feed: {
      title: 'Fix these first',
      items: [
        { tag: '9 days', title: 'Fire extinguishers past inspection date — Tower B', meta: 'Critical · Site audit' },
        { tag: '6 days', title: 'Two vendor invoices missing GST details', meta: 'High · Finance audit' },
        { tag: '4 days', title: 'Crane load test certificate not uploaded', meta: 'High · Plant audit' },
        { tag: '3 days', title: 'First-aid kits incomplete at Site 2', meta: 'Medium · Site audit' },
        { tag: '2 days', title: 'Material register not signed for November', meta: 'Medium · Store audit' },
        { tag: '1 day', title: 'Two workers without ID cards at the gate', meta: 'Low · Security audit' },
      ],
    },
  },
}
