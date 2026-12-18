import { Eye, Heart, Percent, Users } from 'lucide-react'
import { fmt, pctText } from '../../services/postInsights'
import { change } from '../../services/socialAnalytics'

// The four headline numbers of the dashboard. Each works on any summed row the
// analytics give (whole group, one platform, one company): { followers, views,
// engagements, rate, net, prev: { followers, views, engagements, rate } }.
//   get / prev   the number now and in the previous period
//   delta        how it moved: a fraction (0.12 = +12%), or points for the rate
//   point        one point of the trend chart (one day, or one month)
//   fine         optional: a more exact format for the insights panel
export const kpiMetrics = [
  {
    id: 'followers', label: 'Followers', icon: Users, tone: 'brand', show: fmt,
    get: (r) => r.followers, prev: (r) => r.prev.followers,
    delta: (r) => change(r.followers, r.prev.followers),
    point: (d) => d.followers, pointLabel: 'New followers',
    what: 'People following our accounts. Someone who follows us on two platforms counts twice. The chart shows followers gained minus those who left.',
  },
  {
    id: 'views', label: 'Views', icon: Eye, tone: 'warn', show: fmt,
    get: (r) => r.views, prev: (r) => r.prev.views,
    delta: (r) => change(r.views, r.prev.views),
    point: (d) => d.views, pointLabel: 'Views',
    what: 'Times our posts were seen, old posts included. Repeat views count.',
  },
  {
    id: 'engagements', label: 'Engagements', icon: Heart, tone: 'info', show: fmt,
    get: (r) => r.engagements, prev: (r) => r.prev.engagements,
    delta: (r) => change(r.engagements, r.prev.engagements),
    point: (d) => d.engagements, pointLabel: 'Engagements',
    what: 'Likes, comments, shares and saves people gave our posts.',
  },
  {
    id: 'rate', label: 'Engagement rate', icon: Percent, tone: 'good', show: pctText, points: true,
    fine: (r) => `${(r * 100).toFixed(2)}%`, // two decimals where small moves matter
    get: (r) => r.rate, prev: (r) => r.prev.rate,
    delta: (r) => (r.prev.rate ? r.rate - r.prev.rate : null),
    point: (d) => (d.views ? d.engagements / d.views : 0), pointLabel: 'Engagement rate',
    what: 'Engagements for every 100 views. Shows how interesting posts are, whatever the audience size.',
  },
]

export const kpiById = Object.fromEntries(kpiMetrics.map((m) => [m.id, m]))
