// The 4 platform slots in the sidebar selector.
// Slots 3 and 4 are reserved (NA) until we decide what goes there.
export const platforms = [
  { id: 'social', short: 'SM', name: 'Social Media', enabled: true },
  { id: 'audit', short: 'AU', name: 'Audit', enabled: true },
  { id: 'na-3', short: 'NA', name: 'Not assigned', enabled: false },
  { id: 'na-4', short: 'NA', name: 'Not assigned', enabled: false },
]

// Social channels we post to (used by the Planner and AI Poster)
export const channels = [
  { id: 'instagram', name: 'Instagram', short: 'IG', color: '#FF0069' },
  { id: 'linkedin', name: 'LinkedIn', short: 'in', color: '#0a66c2' },
  { id: 'facebook', name: 'Facebook', short: 'f', color: '#0866FF' },
  { id: 'x', name: 'X', short: 'X', color: '#71767b' },
  { id: 'youtube', name: 'YouTube', short: 'YT', color: '#FF0000' },
]

export const channelById = Object.fromEntries(channels.map((c) => [c.id, c]))
