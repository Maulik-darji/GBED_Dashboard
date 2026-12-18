// Demo results for the AI Researcher. Each tab matches one research job.
// Competitor posts live in data/competitors.js.

export const researchTabs = [
  { id: 'competitors', label: 'Competitor posts', hint: 'What competitors posted and how it performed.' },
  { id: 'positioning', label: 'Our positioning', hint: 'Angles where we can stand out.' },
]

export const researchItems = {
  positioning: [
    { title: 'Lead with on-time delivery', source: 'Based on 12 competitor posts', time: 'Today', summary: 'No competitor is talking about delivery dates. Our record is a clear gap to own.', relevance: 'High' },
    { title: 'Show safety as a culture, not a rule', source: 'Based on competitor posts', time: 'Today', summary: 'New safety rules make this timely. Use real site footage.', relevance: 'High' },
    { title: 'People behind the projects', source: 'Based on engagement data', time: 'This week', summary: 'People stories beat project photos on comments. Start a monthly series.', relevance: 'Medium' },
    { title: 'Drone and time-lapse as a monthly habit', source: 'Based on competitor reach', time: 'This week', summary: 'Drone content gets 2–3× reach. Drone surveys are now required anyway, so reuse them.', relevance: 'High' },
    { title: 'Sustainability in every project', source: 'Based on competitor posts', time: 'This week', summary: 'Few competitors post about green practices. Share waste and water savings.', relevance: 'Medium' },
    { title: 'Careers content for young engineers', source: 'Based on hiring-post comments', time: 'Last week', summary: 'Strong interest in "what it is like to work here" posts.', relevance: 'Medium' },
    { title: 'Local pride: Gujarat projects', source: 'Based on location data', time: 'Last week', summary: 'Posts naming the city get more local shares.', relevance: 'Low' },
  ],
}
