import { toneVar } from '../ui/tones'

// Half-circle gauge, 0–100. The value sits inside the arc; 0 and 100 sit under
// the two ends of the track, clear of the rounded caps.
export default function Gauge({ value, label, tone = 'brand' }) {
  const r = 64
  const cx = 80
  const cy = 80
  const len = Math.PI * r // length of the half circle
  const arc = `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`
  const v = Math.max(0, Math.min(100, value))
  return (
    <div className="w-[176px] text-center">
      <svg viewBox="0 0 160 100" className="w-full" role="img" aria-label={`${v}% ${label}`}>
        <path d={arc} fill="none" stroke="var(--line)" strokeWidth="13" strokeLinecap="round" />
        <path
          d={arc}
          fill="none"
          stroke={toneVar[tone]}
          strokeWidth="13"
          strokeLinecap="round"
          strokeDasharray={`${(v / 100) * len} ${len}`}
          className="gauge-arc"
          style={{ '--gauge-len': len }}
        />
        <text x={cx} y={cy - 6} textAnchor="middle" fontSize="30" fontWeight="800" fill="currentColor">
          {v}%
        </text>
        <text x={cx - r} y={cy + 17} textAnchor="middle" fontSize="9" fontWeight="600" fill="var(--muted)">0</text>
        <text x={cx + r} y={cy + 17} textAnchor="middle" fontSize="9" fontWeight="600" fill="var(--muted)">100</text>
      </svg>
      <p className="mt-2 text-xs text-muted">{label}</p>
    </div>
  )
}
