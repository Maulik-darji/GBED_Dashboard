import { Building2, ClipboardCheck, CalendarDays, CalendarRange, Images, LayoutGrid, Newspaper, PenLine, Send, Settings } from 'lucide-react'

// Every page in the sidebar. `key` is what RBAC permissions refer to.
// `adminOnly` pages can never be given to other roles.
export const navSections = [
  {
    items: [
      { key: 'master', label: 'Master Home', to: '/master', icon: Building2 },
      { key: 'home', label: 'Dashboard', to: '/', icon: LayoutGrid },
      { key: 'approvals', label: 'Approvals', to: '/approvals', icon: ClipboardCheck },
    ],
  },
  {
    title: 'AI Center',
    items: [
      // Personal copy only: posts for real to your own accounts
      { key: 'publisher', label: 'Auto-post (live)', to: '/publisher', icon: Send },
      { key: 'researcher', label: 'AI Researcher', to: '/ai/researcher', icon: Newspaper },
      { key: 'poster', label: 'AI Poster', to: '/ai/poster', icon: PenLine },
      { key: 'media', label: 'Media Collector', to: '/ai/media', icon: Images },
    ],
  },
  {
    items: [
      // Published, Scheduled and Draft posts, one page each (opens on Scheduled); sits next to Planner
      { key: 'posts', label: 'Content calendar', to: '/posts', icon: CalendarRange },
      { key: 'planner', label: 'Planner', to: '/planner', icon: CalendarDays },
      { key: 'settings', label: 'Settings', to: '/settings', icon: Settings, adminOnly: true },
    ],
  },
]

export const navItems = navSections.flatMap((s) => s.items)
