// What each platform's official API really gives us and what it costs, checked
// against the platforms' developer docs in Dec 2026. The dashboard and post pages only show
// numbers listed here, so the demo matches what the real integration can do.
//
// Post-level metric keys used across the app:
//   views    times the post was seen (repeat views count)
//   reach    unique people who saw it (not every platform gives this)
//   likes    likes / reactions
//   comments comments / replies
//   shares   shares / reposts
//   saves    saves / bookmarks
//   clicks   clicks on the post or its link
//   watch    minutes watched (video)

export const apiInfo = {
  linkedin: {
    api: 'LinkedIn Community Management API',
    connect: 'A Page admin signs in with LinkedIn once.',
    access: 'LinkedIn has to approve our app for this API (business verification). No fee.',
    delay: 'Usually within a day',
    history: 'Last 12 months (rolling)',
    account: ['Followers', 'New followers per day', 'Impressions', 'Clicks', 'Reactions, comments, reposts', 'Page views', 'Followers by industry, job function, seniority, location'],
    labels: { views: 'Impressions', reach: 'Unique impressions', likes: 'Reactions', comments: 'Comments', shares: 'Reposts', clicks: 'Clicks' },
    missing: ['Saves', 'Ad results (they come from the separate LinkedIn Ads API)'],
    docs: 'https://learn.microsoft.com/en-us/linkedin/marketing/community-management/organizations/share-statistics',
    cost: {
      price: 'Free',
      free: 'No charge for any call. LinkedIn must approve our app first (Development tier, then Standard tier after review).',
      limits: 'Daily call limits per app and per signed-in admin, reset at midnight UTC. LinkedIn sets them per endpoint and shows them in the Developer Portal.',
      more: 'Higher limits come with the Standard tier, at no cost.',
      paid: [],
      link: 'https://learn.microsoft.com/en-us/linkedin/shared/api-guide/concepts/rate-limits',
    },
  },
  instagram: {
    api: 'Instagram API (Meta Graph API)',
    connect: 'Our Instagram must be a Business account linked to our Facebook Page; an admin signs in with Facebook.',
    access: 'Meta app review for the insights permissions. No fee.',
    delay: 'Up to 48 hours',
    history: 'Up to 2 years; story numbers only for 24 hours, so we save them daily',
    account: ['Followers', 'New followers per day', 'Views', 'Accounts reached', 'Profile visits', 'Followers by city, country, age, gender (100+ followers)'],
    labels: { views: 'Views', reach: 'Reach', likes: 'Likes', comments: 'Comments', shares: 'Shares', saves: 'Saves' },
    missing: ['Impressions (replaced by Views in April 2025)', 'Link clicks (Instagram posts have no links)'],
    docs: 'https://developers.facebook.com/docs/instagram-platform/reference/instagram-media/insights/',
    cost: {
      price: 'Free',
      free: 'No charge for any call. Needs Meta app review and business verification.',
      limits: 'Calls per hour per account (Meta’s “Business Use Case” limits). They grow with how many people engage with the account.',
      more: 'Limits rise on their own as the account grows. No paid tier.',
      paid: [],
      link: 'https://developers.facebook.com/docs/graph-api/overview/rate-limiting/',
    },
  },
  facebook: {
    api: 'Facebook Pages API (Meta Graph API)',
    connect: 'A Page admin signs in with Facebook once.',
    access: 'Meta app review for the Page insights permissions. No fee.',
    delay: 'Usually within a day',
    history: 'Up to 2 years',
    account: ['Followers', 'New follows per day', 'Views', 'Viewers (people reached)', 'Post engagements'],
    labels: { views: 'Views', reach: 'Viewers', likes: 'Reactions', comments: 'Comments', shares: 'Shares', clicks: 'Clicks' },
    missing: ['Impressions and Page fans (removed Nov 2025, replaced by Views and Followers)', 'Followers by age or city (removed)', 'Saves'],
    docs: 'https://developers.facebook.com/documentation/pages-api/platforminsights/page/deprecated-metrics',
    cost: {
      price: 'Free',
      free: 'No charge for any call. Needs Meta app review and business verification.',
      limits: 'Calls per hour per Page (Meta’s “Business Use Case” limits). They grow with how many people engage with the Page.',
      more: 'Limits rise on their own as the Page grows. No paid tier.',
      paid: [],
      link: 'https://developers.facebook.com/docs/graph-api/overview/rate-limiting/',
    },
  },
  youtube: {
    api: 'YouTube Data API + YouTube Analytics API',
    connect: 'The channel owner signs in with Google once.',
    access: 'Free, within Google’s daily request quota.',
    delay: '1 to 3 days',
    history: 'The whole channel history',
    account: ['Subscribers', 'Subscribers gained and lost', 'Views', 'Watch time', 'Average view duration', 'Thumbnail click-through rate', 'Traffic sources', 'Viewers by age, gender, country'],
    labels: { views: 'Views', likes: 'Likes', comments: 'Comments', shares: 'Shares', watch: 'Watch time' },
    missing: ['Unique people reached'],
    docs: 'https://developers.google.com/youtube/analytics/metrics',
    cost: {
      price: 'Free',
      free: 'No charge for any call. 10,000 quota units a day per Google Cloud project for the Data API; reading a channel or a list of videos costs 1 unit. The Analytics API has its own quota (1 unit per report).',
      limits: 'Quota resets every day at midnight Pacific time.',
      more: 'More quota is free: fill in Google’s quota extension form and pass a compliance audit.',
      paid: [],
      unitsPerAccountDay: 5, // channel stats + recent videos + one analytics report
      dailyQuota: 10000,
      link: 'https://developers.google.com/youtube/v3/determine_quota_cost',
    },
  },
  x: {
    api: 'X API v2',
    connect: 'Our X account signs in once.',
    access: 'Paid: pay-per-use credits (see costs). Link clicks need X’s Enterprise plan.',
    delay: 'Near real time',
    history: 'Public counts for all our posts',
    account: ['Followers'],
    labels: { views: 'Views', likes: 'Likes', comments: 'Replies', shares: 'Reposts + quotes', saves: 'Bookmarks' },
    missing: ['Link clicks and profile clicks (Enterprise plan only)', 'Unique people reached'],
    docs: 'https://docs.x.com/x-api/getting-started/pricing',
    cost: {
      price: 'Pay per use',
      free: 'No free monthly allowance. You buy prepaid credits in US dollars and each call takes a little; failed calls are not charged.',
      limits: 'Up to 3 million post reads a month on pay per use.',
      more: 'Above that, or for link clicks and detailed analytics: X’s Enterprise plan, priced by a sales contract.',
      paid: [
        ['Read our own posts and stats', 0.001, 'per item'],
        ['Read anyone else’s post', 0.005, 'per post'],
        ['Read a user profile', 0.01, 'per user'],
        ['Publish a post', 0.015, 'per post'],
        ['Publish a post with a link', 0.2, 'per post'],
      ],
      link: 'https://docs.x.com/x-api/getting-started/pricing',
    },
  },
}

// Things no platform API gives us, however much we pay
export const notFromAnyApi = [
  'One combined “people reached” number across platforms: each platform counts unique people on its own, and they can’t be added up.',
  'Competitors’ private numbers: for other companies we only see public counts such as likes, comments and YouTube views.',
  'Ad results: paid campaigns are reported by each platform’s separate Ads API.',
]

// What our use of the X API would cost in a month (the only paid API).
// accounts: X accounts connected; posts: posts we publish on X in a month.
// Each post's numbers are re-read once a day for 30 days; half our posts carry a link.
export function xMonthlyCost({ accounts, posts }) {
  const rate = Object.fromEntries(apiInfo.x.cost.paid.map(([k, v]) => [k, v]))
  const reads = posts * 30 + accounts * 30 // post stats + follower count, daily
  const withLink = Math.round(posts / 2)
  const readCost = reads * rate['Read our own posts and stats']
  const publishCost = withLink * rate['Publish a post with a link'] + (posts - withLink) * rate['Publish a post']
  return { reads, readCost, posts, withLink, publishCost, total: readCost + publishCost }
}

// Does this platform give `metric` for a post?
export const hasMetric = (channel, metric) => Boolean(apiInfo[channel]?.labels[metric])

// What this platform calls `metric`, e.g. LinkedIn calls views "Impressions"
export const metricLabel = (channel, metric) => apiInfo[channel]?.labels[metric]
