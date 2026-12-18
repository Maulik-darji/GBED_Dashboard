import { ArrowRight } from 'lucide-react'
import Sparkline from '../charts/Sparkline'
import { toneText } from './tones'

// Number card: label + share at the top, big number, note, trend line at the bottom.
// With onClick it becomes a button (e.g. to list what was counted).
export default function StatCard({ label, value, pct, note, sub, tone, trend, onClick }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`group flex flex-col overflow-hidden rounded-2xl border border-line bg-card text-left ${onClick ? 'cursor-pointer transition hover:border-brand focus-visible:border-brand focus-visible:outline-none' : ''}`}
    >
      <div className="flex w-full items-center justify-between px-5 pt-4">
        <span className="flex items-center gap-1.5 text-sm font-bold">
          {label}
          {onClick && <ArrowRight size={14} className="text-muted opacity-0 transition group-hover:translate-x-0.5 group-hover:text-brand group-hover:opacity-100" />}
        </span>
        <span className="rounded-md bg-hover px-1.5 py-0.5 text-[11px] font-bold text-muted">{pct}</span>
      </div>
      <div className="flex w-full items-end justify-between gap-3 px-5 pt-1">
        <span className={`text-5xl font-extrabold tracking-tight ${toneText[tone]}`}>{value}</span>
        <span className="pb-1.5 text-right text-xs text-muted">{note}</span>
      </div>
      <p className="w-full px-5 pt-1 text-right text-[10px] text-muted">{sub}</p>
      <div className="mt-auto w-full pt-1">
        <Sparkline data={trend} tone={tone} />
      </div>
    </Tag>
  )
}
