import { demoOnly } from '../config/demo'
import { hdLogos } from './competitorLogos'
// Top 10 competitors the AI Researcher watches, and their real public posts.
// The list can be changed on the Researcher page ("Choose competitors").

// Company websites, used to show each company's own logo (its site icon).
// Companies whose website could not be confirmed are left out and show initials.
export const companyDomains = {
  "Larsen & Toubro": 'larsentoubro.com',
  "Tata Projects": 'tataprojects.com',
  "Afcons Infrastructure": 'afcons.com',
  "Dilip Buildcon": 'dilipbuildcon.com',
  "G R Infraprojects": 'grinfra.com',
  "PNC Infratech": 'pncinfratech.com',
  "KNR Constructions": 'knrcl.com',
  "H.G. Infra Engineering": 'hginfra.com',
  "Ashoka Buildcon": 'ashokabuildcon.com',
  "IRB Infrastructure": 'irb.co.in',
  "Shapoorji Pallonji": 'shapoorjipallonji.com',
  "Megha Engineering & Infrastructures": 'meil.in',
  "NCC Limited": 'ncclimited.com',
  "Hindustan Construction Company": 'hccindia.com',
  "J Kumar Infraprojects": 'jkumar.com',
  "Sadbhav Engineering": 'sadbhaveng.com',
  "Montecarlo": 'montecarlo.co.in',
  "Ceigall India": 'ceigall.com',
  "Rail Vikas Nigam (RVNL)": 'rvnl.org',
  "IRCON International": 'ircon.org',
  "NBCC (India)": 'nbccindia.in',
  "Patel Engineering": 'pateleng.com',
  "ITD Cementation India": 'itdcem.co.in',
  "Kalpataru Projects International": 'kalpataruprojects.com',
  "KEC International": 'kecrpg.com',
  "Ahluwalia Contracts": 'acilnet.com',
  "Capacit'e Infraprojects": 'capacite.in',
  "PSP Projects": 'pspprojects.com',
  "B L Kashyap & Sons": 'blkashyap.com',
  "Apco Infratech": 'apcoinfra.com',
  "Navayuga Engineering": 'necltd.com',
  "Welspun Enterprises": 'welspunenterprises.com',
  "GMR Group": 'gmrgroup.in',
  "Adani Road Transport": 'adani.com',
  "Cube Highways": 'cubehighways.com',
  "Vishnu Prakash R Punglia": 'vprp.co.in',
  "Rithwik Projects": 'rithwikprojects.com',
  "Gayatri Projects": 'gayatri.co.in',
  "Simplex Infrastructures": 'simplexinfra.com',
  "Ramky Infrastructure": 'ramkyinfrastructure.com',
  "Varaha Infra": 'varahainfra.com',
  "Sterling and Wilson": 'sterlingandwilson.com',
  "Tata Realty and Infrastructure": 'tril.co.in',
  "Engineers India Limited": 'engineersindia.com',
}

// HD logo stored in the project when we have one, otherwise the company's site icon
export const logoUrl = (name) =>
  hdLogos[name] || (companyDomains[name] ? `https://www.google.com/s2/favicons?domain=${companyDomains[name]}&sz=128` : null)

export const defaultCompetitors = [
  { id: 'lt', name: 'Larsen & Toubro', focus: 'Roads, metro, buildings', color: '#2563eb' },
  { id: 'tata', name: 'Tata Projects', focus: 'Urban infra, metro, industrial', color: '#0ea5e9' },
  { id: 'afcons', name: 'Afcons Infrastructure', focus: 'Bridges, tunnels, marine', color: '#7c3aed' },
  { id: 'dbl', name: 'Dilip Buildcon', focus: 'Highways, irrigation', color: '#dc2626' },
  { id: 'gr', name: 'G R Infraprojects', focus: 'Highways, railways', color: '#059669' },
  { id: 'pnc', name: 'PNC Infratech', focus: 'Highways, airports', color: '#d97706' },
  { id: 'knr', name: 'KNR Constructions', focus: 'Roads, irrigation', color: '#4b5563' },
  { id: 'hg', name: 'H.G. Infra Engineering', focus: 'Highways, expressways', color: '#db2777' },
  { id: 'ashoka', name: 'Ashoka Buildcon', focus: 'Roads, bridges, power', color: '#0891b2' },
  { id: 'irb', name: 'IRB Infrastructure', focus: 'Toll roads, BOT highways', color: '#65a30d' },
]

// REAL posts: public videos from each company's official YouTube channel.
// Collected on 11 Dec 2026; view counts and ages are as of that day.
// PNC, KNR and IRB had no official YouTube channel in search, so none are listed.
// LinkedIn and Instagram posts need the research service (they require sign-in).
export const COLLECTED_ON = '11 Dec 2026'

// [competitor, YouTube video id, title, views, uploaded, length]
const rows = [
  ['lt', "Qnpw4VEayHg", "L&T - We Take The Leap", 21142, "1y ago", "4:37"],
  ['lt', "H6zVAq2anlo", "A M Naik Heavy Engineering Complex - A journey of sustainability", 4584, "6mo ago", "4:21"],
  ['lt', "gWPVxY0dIbg", "L&T: Leap to New Heights | Larsen & Toubro | National Geographic India", 18060, "7mo ago", "19:52"],
  ['lt', "_kx1QuIuFKQ", "3D Printing In Construction, In The Spotlight", 8285, "2y ago", "14:43"],
  ['tata', "qktNJz9WN7U", "Tata Projects Limited", 1204, "6mo ago", "4:40"],
  ['tata', "xZfiSqmNVlM", "Tata Projects Corporate Film 2024", 2167, "1y ago", "3:06"],
  ['tata', "XDWDHOJhZNY", "Tata Projects shapes the next generation of project managers through the PM@10 program", 532, "1y ago", "2:42"],
  ['tata', "PZtdfWTFpm4", "Beneath the Scaffolds: Hard Hats, Real Talks | Episode 3: Hiring Hustle", 284, "1y ago", "13:22"],
  ['tata', "ReOKecV0ldw", "Tata Projects, Transforming Lives by building MTHL", 427405, "2y ago", "7:30"],
  ['afcons', "p2nWv2LyQjM", "Afcons in Jammu & Kashmir", 44513, "9mo ago", "9:23"],
  ['afcons', "fTmxXiuJlYU", "India\u2019s Biggest TBM Cutter Head | MAHSR C-2 Project", 1202, "6mo ago", "1:16"],
  ['afcons', "Lwpx33x3QWE", "Afcons Wins Construction Contractor of the Year | 16th Construction Week Awards", 1121, "1mo ago", "1:13"],
  ['dbl', "ckYge21Mbms", "Urga-Pathalgaon Section NH-130A on EPC Mode in the State of Chhattisgarh", 659, "1mo ago", "0:57"],
  ['dbl', "j77n-BScV-M", "Varanasi \u2013 Dagmagpur (Package-I) on EPC Mode in the State of Uttar Pradesh", 172, "1mo ago", "0:57"],
  ['dbl', "UThmeUVPsak", "Badminton | DBL 40th Anniversary | Sports Tournament", 292, "1mo ago", "0:43"],
  ['gr', "b4-1fUZhLAY", "Pune Ring Road | Project Overview | G R Infraprojects Limited", 6832, "10mo ago", "5:16"],
  ['gr', "-_1m7ZenPdw", "GRIL MD, Mr. Ajendra Kumar Agarwal on CNBC Awaaz | Big Order Win! Secures INR 2441 Cr NHAI Project", 1727, "8mo ago", "6:05"],
  ['hg', "uAfn58X4u0E", "HG Infra Corporate Film 2025", 9048, "1y ago", "10:14"],
  ['hg', "fBM7ViqJvsg", "Exploring the Excellence: Inside HGIEL's State-of-the-Art Project Site Camp!", 15032, "2y ago", "6:40"],
  ['hg', "Kv5g2dJ2_GU", "POSH Awareness & Capacity Building Session | HG Infra Engineering Limited", 608, "9mo ago", "2:33"],
  ['ashoka', "79qZyH5FC8g", "Ashoka Buildcon Limited", 17158, "5y ago", "1:31"],
]

const viewsText = (n) => (n >= 1e5 ? `${(n / 1e5).toFixed(1).replace(/\.0$/, '')} lakh` : n.toLocaleString('en-IN'))

// How each video did compared with that company's other videos
const median = (list) => {
  const s = [...list].sort((a, b) => a - b)
  return s.length ? s[Math.floor(s.length / 2)] : 0
}
const usual = {}
for (const [c] of rows) usual[c] ||= median(rows.filter((r) => r[0] === c).map((r) => r[3]))

// A saved snapshot, so it shows only with demo data on (Settings → Demo data)
// Only each company's first video, to keep the demo short
const firstPerCompany = rows.filter((r, i) => rows.findIndex((x) => x[0] === r[0]) === i)
export const competitorPosts = demoOnly(firstPerCompany).map(([competitor, videoId, title, views, when, length], i) => {
  const ratio = usual[competitor] ? views / usual[competitor] : 1
  const relevance = ratio >= 2 ? 'High' : ratio >= 0.7 ? 'Medium' : 'Low'
  const compare = ratio >= 2 ? `About ${Math.round(ratio)}× their usual views.` : ratio >= 0.7 ? 'In line with their usual views.' : 'Below their usual views.'
  return {
    id: `yt-${i}`,
    competitor,
    channel: 'youtube',
    title,
    views,
    viewsText: viewsText(views),
    time: when,
    summary: `${viewsText(views)} views · ${length} long. ${compare}`,
    relevance,
    url: `https://www.youtube.com/watch?v=${videoId}`,
    thumb: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
  }
})

// Companies you can search and pick from in "Choose competitors".
// A starting list of 50 Indian infrastructure and construction companies.
// It is not an official ranking; edit it as needed.
export const companyDirectory = [
  ['Larsen & Toubro', 'Roads, metro, buildings'],
  ['Tata Projects', 'Urban infra, metro, industrial'],
  ['Afcons Infrastructure', 'Bridges, tunnels, marine'],
  ['Dilip Buildcon', 'Highways, irrigation'],
  ['G R Infraprojects', 'Highways, railways'],
  ['PNC Infratech', 'Highways, airports'],
  ['KNR Constructions', 'Roads, irrigation'],
  ['H.G. Infra Engineering', 'Highways, expressways'],
  ['Ashoka Buildcon', 'Roads, bridges, power'],
  ['IRB Infrastructure', 'Toll roads, BOT highways'],
  ['Shapoorji Pallonji', 'Buildings, infrastructure'],
  ['Megha Engineering & Infrastructures', 'Irrigation, roads, energy'],
  ['NCC Limited', 'Buildings, roads, water'],
  ['Hindustan Construction Company', 'Tunnels, hydro, bridges'],
  ['J Kumar Infraprojects', 'Metro, flyovers, roads'],
  ['Sadbhav Engineering', 'Highways, irrigation'],
  ['Montecarlo', 'Highways, railways'],
  ['Gawar Construction', 'Highways'],
  ['Ceigall India', 'Highways, flyovers'],
  ['Rail Vikas Nigam (RVNL)', 'Railways'],
  ['IRCON International', 'Railways, highways'],
  ['NBCC (India)', 'Buildings, redevelopment'],
  ['Patel Engineering', 'Hydro, tunnels, irrigation'],
  ['ITD Cementation India', 'Marine, metro, foundations'],
  ['Kalpataru Projects International', 'Power lines, buildings, roads'],
  ['KEC International', 'Power lines, railways, civil'],
  ['Ahluwalia Contracts', 'Buildings'],
  ["Capacit'e Infraprojects", 'Buildings'],
  ['PSP Projects', 'Buildings, industrial'],
  ['B L Kashyap & Sons', 'Buildings'],
  ['Oriental Structural Engineers', 'Highways'],
  ['Apco Infratech', 'Highways, expressways'],
  ['Navayuga Engineering', 'Tunnels, bridges, ports'],
  ['Welspun Enterprises', 'Roads, water'],
  ['GMR Group', 'Airports, highways, energy'],
  ['Adani Road Transport', 'Highways'],
  ['Cube Highways', 'Highway assets'],
  ['Vishnu Prakash R Punglia', 'Water, railways, roads'],
  ['Ravi Infrabuild Projects', 'Highways'],
  ['Agroh Infrastructure Developers', 'Highways'],
  ['Rithwik Projects', 'Irrigation, roads'],
  ['Gayatri Projects', 'Roads, irrigation'],
  ['Simplex Infrastructures', 'Buildings, bridges, power'],
  ['Ramky Infrastructure', 'Water, buildings, roads'],
  ['Varaha Infra', 'Highways'],
  ['Barbrik Project', 'Highways, bridges'],
  ['MKC Infrastructure', 'Highways'],
  ['Sterling and Wilson', 'Solar and power EPC'],
  ['Tata Realty and Infrastructure', 'Roads, commercial'],
  ['Engineers India Limited', 'Industrial, energy'],
].map(([name, focus]) => ({ name, focus }))
