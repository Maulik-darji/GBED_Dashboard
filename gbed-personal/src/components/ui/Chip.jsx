import clsx from 'clsx'
import { channelById } from '../../config/platforms'
import BrandLogo from './BrandLogo'

// Small monospace tag, like the company codes in MoM Tracker.
export function Chip({ children, className }) {
  return (
    <span className={clsx('inline-flex items-center rounded-md border border-line bg-page px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wide text-muted', className)}>
      {children}
    </span>
  )
}

// Platform logo (and the name, if asked) for a social channel.
export function ChannelChip({ id, showName = false }) {
  const c = channelById[id]
  if (!c) return null
  return (
    <span title={c.name} className={clsx('inline-flex items-center gap-1.5 rounded-md border border-line bg-page text-[11px] font-semibold', showName ? 'px-1.5 py-0.5' : 'p-1')}>
      <BrandLogo id={id} size={showName ? 15 : 16} title={c.name} />
      {showName && c.name}
    </span>
  )
}

const statusStyle = {
  Draft: 'bg-hover text-muted',
  'Sent for approval': 'bg-warn/15 text-warn', // a draft waiting for its approver
  Scheduled: 'bg-info/15 text-info',
  Published: 'bg-good/15 text-good',
  Critical: 'bg-danger-bg text-danger',
  High: 'bg-warn/15 text-warn',
  Medium: 'bg-info/15 text-info',
  Low: 'bg-hover text-muted',
  // High/Medium/Low are also used for research relevance
}

export function StatusBadge({ status }) {
  return (
    <span className={clsx('inline-flex rounded-md px-2 py-0.5 text-[11px] font-bold', statusStyle[status] || 'bg-hover text-muted')}>
      {status}
    </span>
  )
}
