import clsx from 'clsx'

// Shared look of the two selector boxes at the top of the sidebar
// (platform and company): a code badge (CodeBadge.jsx), the name, and a menu below.

// `parent`: the Patel Group itself is picked, shown in light orange
export const triggerBox = (open, collapsed, parent = false) => clsx(
  'flex w-full items-center gap-3 rounded-xl border text-left transition',
  parent ? 'border-brand/50 bg-brand/10 hover:border-brand' : ['bg-card', open ? 'border-text/70' : 'border-line hover:border-text/40'],
  collapsed ? 'justify-center p-1.5' : 'px-2 py-2',
)

// Where it opens comes from useMenuPlace
export const menuShell = 'anim-pop z-30 overflow-y-auto rounded-2xl border border-line bg-card p-1.5 shadow-xl'

export const menuRow = (selected) => clsx(
  'flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-[15px] font-medium transition disabled:cursor-not-allowed disabled:opacity-45',
  selected ? 'bg-hover' : 'enabled:hover:bg-hover/50',
)
