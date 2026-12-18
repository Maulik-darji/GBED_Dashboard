import { useId } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { toneVar } from '../ui/tones'

// 4500 -> 4.5k so the axis stays narrow
const compact = (n) => (n >= 1000 ? `${+(n / 1000).toFixed(1)}k` : n)

function TipBox({ active, payload, label, series, format }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border border-line bg-card px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-bold">{label}</p>
      {series.map((s) => {
        const p = payload.find((x) => x.dataKey === s.key)
        return (
          <p key={s.key} className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full" style={{ background: toneVar[s.tone] }} />
            <span className="flex-1 text-muted">{s.label}</span>
            <span className="font-bold">{p?.value == null ? '—' : format ? format(p.value) : p.value.toLocaleString()}</span>
          </p>
        )
      })}
    </div>
  )
}

// Weekly multi-line area chart, like "New tasks every week" in MoM Tracker.
// `format`: how values read in the tooltip and axis (e.g. percentages).
// `animate`: draw the line in when the chart appears.
// `fit`: the axis spans the data instead of starting at 0, so small moves show.
export default function TrendChart({ data, series, height = 220, format, animate = false, fit = false }) {
  const id = useId().replace(/:/g, '')
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <defs>
          {series.map((s) => (
            <linearGradient key={s.key} id={`${id}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={toneVar[s.tone]} stopOpacity={0.3} />
              <stop offset="100%" stopColor={toneVar[s.tone]} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="4 4" />
        <XAxis dataKey="week" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--muted)' }} />
        <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--muted)' }} width={fit ? 48 : 40} tickFormatter={format || compact}
          domain={fit ? [(min) => min - (Math.abs(min) * 0.04 || 1), (max) => max + (Math.abs(max) * 0.04 || 1)] : undefined} />
        <Tooltip content={<TipBox series={series} format={format} />} cursor={{ stroke: 'var(--line)' }} />
        {series.map((s) => (
          <Area
            key={s.key}
            type="monotone"
            dataKey={s.key}
            stroke={toneVar[s.tone]}
            strokeWidth={2}
            fill={`url(#${id}-${s.key})`}
            isAnimationActive={animate}
            animationDuration={800}
            animationEasing="ease-out"
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  )
}
