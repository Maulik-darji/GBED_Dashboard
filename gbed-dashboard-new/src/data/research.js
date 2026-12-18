// SAMPLE results for the AI Researcher, only with demo data on.
// Each tab matches one research job. Competitor posts live in data/competitors.js.
import { demoOnly } from '../config/demo'

export const researchTabs = [
  { id: 'competitors', label: 'Competitor posts', hint: 'What competitors posted and how it performed.' },
  { id: 'positioning', label: 'Our positioning', hint: 'Angles where we can stand out.' },
]

export const researchItems = {
  positioning: demoOnly([
    { title: 'Show the work, not just the result', source: 'Based on competitor posts', time: 'Today', summary: 'Most competitors post finished projects. Short clips of work in progress would set us apart.', relevance: 'High' },
    { title: 'Name the city in every project post', source: 'Based on location data', time: 'This week', summary: 'Posts that name the city tend to get more local shares.', relevance: 'Medium' },
    { title: 'A monthly people story', source: 'Based on engagement data', time: 'Last week', summary: 'Posts about engineers and crews get more comments than project photos. Make it a regular series.', relevance: 'Medium' },
  ]),
}
