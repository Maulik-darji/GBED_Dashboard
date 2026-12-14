import { useId } from 'react'
import { Area, AreaChart, ResponsiveContainer } from 'recharts'
import { toneVar } from '../ui/tones'

// Tiny trend line with a soft fill, no axes.
export default function Sparkline({ data, tone = 'brand', height = 36 }) {
  const id = useId().replace(/:/g, '')
  const points = data.map((v, i) => ({ i, v }))
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={points} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={toneVar[tone]} stopOpacity={0.35} />
            <stop offset="100%" stopColor={toneVar[tone]} stopOpacity={0} />
          </linearGradient>
        </defs>
        <Area type="monotone" dataKey="v" stroke={toneVar[tone]} strokeWidth={2} fill={`url(#${id})`} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  )
}
