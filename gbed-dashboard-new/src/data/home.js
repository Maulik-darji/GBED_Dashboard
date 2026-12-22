// Layout of the Audit overview. Its numbers, and the sample weeks shown with demo
// data on, come from services/homeStats.js.

const weeks = ['12 Oct', '19 Oct', '26 Oct', '2 Nov', '9 Nov', '16 Nov', '23 Nov', '30 Nov', 'This week']

export const homeData = {
  audit: {
    breakdown: { title: 'Findings by severity', totalLabel: 'findings this cycle' },
    trend: {
      title: 'Findings every week',
      summary: 'No findings yet',
      series: [
        { key: 'opened', label: 'Opened', tone: 'brand' },
        { key: 'open', label: 'Still open', tone: 'danger' },
        { key: 'closed', label: 'Closed', tone: 'good' },
      ],
      data: weeks.map((week) => ({ week, opened: 0, open: 0, closed: 0 })),
    },
  },
}
