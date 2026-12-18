import { demoOnly } from '../config/demo'
// SAMPLE competitor posts for LinkedIn, Instagram, Facebook and X.
// These sites need a signed-in account to read posts, so the posts and their
// numbers below are made up for the demo. The profile links are real: they were
// taken from the social links on each company's own website (11 Dec 2026).
// YouTube posts are real and live in competitors.js.

// Official profiles found on each company's website (missing = not confirmed)
export const officialProfiles = {
  'Larsen & Toubro': { linkedin: 'https://www.linkedin.com/company/larsen-&-toubro-limited', x: 'https://x.com/larsentoubro' },
  'Dilip Buildcon': {
    linkedin: 'https://www.linkedin.com/company/dilip-buildcon-limited',
    instagram: 'https://www.instagram.com/dilip_buildcon_ltd',
    facebook: 'https://www.facebook.com/people/Dilip-Buildcon-Ltd/61554398016932',
  },
  'G R Infraprojects': {
    linkedin: 'https://www.linkedin.com/company/g-r-infraprojects-limited',
    facebook: 'https://www.facebook.com/GRInfraprojects1995',
    x: 'https://twitter.com/grinfraltd',
  },
  'H.G. Infra Engineering': {
    linkedin: 'https://in.linkedin.com/company/hg-infra-engineering-limited',
    instagram: 'https://www.instagram.com/hginfra',
    facebook: 'https://www.facebook.com/hginfra01',
  },
  'Ashoka Buildcon': {
    linkedin: 'https://in.linkedin.com/company/ashoka-buildcon-limited',
    instagram: 'https://www.instagram.com/ashoka_buildcon_official',
    facebook: 'https://www.facebook.com/Ashoka-Buildcon-Ltd-119725704720742',
  },
  // Adani Road Transport is part of the Adani Group; these are the group's profiles
  'Adani Road Transport': {
    linkedin: 'https://www.linkedin.com/company/adani-group',
    instagram: 'https://www.instagram.com/adanionline',
    facebook: 'https://www.facebook.com/AdaniOnline',
    x: 'https://twitter.com/adanionline',
  },
}

// Which companies get sample posts, with a word for their main kind of work
// and a rough audience size (bigger companies get bigger sample numbers).
const companies = [
  ['Larsen & Toubro', 'metro', 9],
  ['Tata Projects', 'metro', 6],
  ['Afcons Infrastructure', 'bridge', 5],
  ['Dilip Buildcon', 'highway', 3],
  ['G R Infraprojects', 'highway', 3],
  ['PNC Infratech', 'highway', 2],
  ['KNR Constructions', 'road', 1.5],
  ['H.G. Infra Engineering', 'expressway', 2.5],
  ['Ashoka Buildcon', 'bridge', 2],
  ['IRB Infrastructure', 'toll road', 3],
  ['Adani Road Transport', 'highway', 7],
]

// [title, summary, kind of post] per platform; {work} becomes the company's work
const templates = {
  linkedin: [
    ['Milestone reached on our {work} project', 'Text post with 4 site photos and thanks to the team.', 'photos'],
    ['We are hiring site engineers', 'Job post for graduate engineers; many comments asking how to apply.', 'text'],
    ['Safety first: one million safe man-hours', 'Certificate photo with a short message from the project head.', 'photo'],
    ['Award for excellence in {work} construction', 'Photo from the award night with the leadership team.', 'photo'],
  ],
  instagram: [
    ['Reel: sunrise over our {work} site', '20-second drone reel set to music, no voice-over.', 'reel'],
    ['Carousel: a week on site in 6 photos', 'Six progress photos with short captions.', 'carousel'],
    ['Meet the crew behind the {work} work', 'Portrait photos of site workers with their stories.', 'carousel'],
    ['Night work on the {work}, time-lapse', 'Short time-lapse of a night shift.', 'reel'],
  ],
  facebook: [
    ['Health camp for families near our site', 'Photo album from a free health check-up camp.', 'album'],
    ['Tree plantation drive with local schools', 'Photos of students planting saplings along the {work}.', 'album'],
    ['Festive greetings from our site teams', 'Greeting card post with the company logo.', 'photo'],
    ['Officials visit the {work} project', 'Album from a site inspection visit.', 'album'],
  ],
  x: [
    ['Progress update on the {work} project', 'Short post with two photos and a project hashtag.', 'photos'],
    ['Thread: how the team sped up {work} work', 'Five-post thread with photos of the method.', 'thread'],
    ['Congratulations to the team on early completion', 'Short thank-you post, reposted by partners.', 'text'],
    ['Live from site: night work on the {work}', 'One photo with a short caption.', 'photo'],
  ],
}

// Small repeatable "random" so the demo looks the same every time
const seeded = (n) => {
  const x = Math.sin(n * 9301 + 49297) * 233280
  return x - Math.floor(x)
}
const ages = ['3h ago', 'Yesterday', '2 days ago', '4 days ago', '6 days ago', '1 week ago', '9 days ago', '2 weeks ago']
const baseReach = { linkedin: 900, instagram: 1400, facebook: 500, x: 300 }

const rows = []
companies.forEach(([name, work, size], ci) => {
  Object.entries(templates).forEach(([channel, list], pi) => {
    for (let k = 0; k < 2; k++) {
      const seed = ci * 31 + pi * 7 + k
      const [title, summary, kind] = list[(ci + k * 2) % list.length]
      const factor = 0.4 + seeded(seed) * 1.6
      const likes = Math.round(baseReach[channel] * size * factor)
      const comments = Math.round(likes * (0.03 + seeded(seed + 1) * 0.06))
      const shares = Math.round(likes * (0.02 + seeded(seed + 2) * 0.05))
      rows.push({ relevance: factor >= 1.4 ? 'High' : factor >= 0.8 ? 'Medium' : 'Low', name, channel, title: title.replace('{work}', work), summary: summary.replace('{work}', work), kind, likes, comments, shares, time: ages[(seed * 3) % ages.length] })
    }
  })
})

const n = (v) => v.toLocaleString('en-IN')

// SAMPLE: only with demo data on, and only every eighth one to keep it short
export const samplePosts = demoOnly(rows.filter((_, i) => i % 8 === 0)).map((r, i) => {
  const interactions = r.likes + r.comments + r.shares
  return {
    id: `sample-${i}`,
    name: r.name,
    channel: r.channel,
    title: r.title,
    views: interactions, // used to compare posts; for samples it means likes + comments + shares
    viewsText: n(interactions),
    metric: 'interactions',
    time: r.time,
    summary: `${n(r.likes)} likes · ${n(r.comments)} comments · ${n(r.shares)} shares. ${r.summary}`,
    relevance: r.relevance,
    url: officialProfiles[r.name]?.[r.channel] || null,
    linkLabel: 'Open profile',
    sample: true,
  }
})
