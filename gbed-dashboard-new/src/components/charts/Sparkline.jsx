import { useId } from 'react'
import { Area, AreaChart, ResponsiveContainer, YAxis } from 'recharts'
import { toneVar } from '../ui/tones'

// Tiny trend line with a soft fill, no axes. `color` overrides the tone (e.g. white on a filled card).
// `fit`: scale to the data's own range instead of from 0, so small changes show.
export default function Sparkline({ data, tone = 'brand', color, height = 36, fit = false }) {
  const id = useId().replace(/:/g, '')
  const c = color || toneVar[tone]
  const points = data.map((v, i) => ({ i, v }))
  const min = Math.min(...data)
  const max = Math.max(...data)
  const pad = (max - min || Math.abs(max) || 1) * 0.15
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={points} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={c} stopOpacity={0.35} />
            <stop offset="100%" stopColor={c} stopOpacity={0} />
          </linearGradient>
        </defs>
        {fit && <YAxis hide domain={[min - pad, max + pad]} />}
        <Area type="monotone" dataKey="v" stroke={c} strokeWidth={2} fill={`url(#${id})`} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  )
}
