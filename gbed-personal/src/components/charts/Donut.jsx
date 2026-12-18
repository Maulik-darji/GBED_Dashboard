import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts'
import { toneVar } from '../ui/tones'

// Donut with the total in the middle and a legend on the right.
// With onSelect, each legend row (and slice) can be clicked.
export default function Donut({ items, total, totalLabel, onSelect }) {
  return (
    <div className="flex flex-wrap items-center gap-6">
      <div className="relative h-[150px] w-[150px] shrink-0">
        <ResponsiveContainer>
          <PieChart>
            <Pie data={items} dataKey="value" onClick={onSelect ? (_, i) => onSelect(items[i]) : undefined} className={onSelect ? 'cursor-pointer' : undefined} innerRadius={50} outerRadius={72} paddingAngle={2} stroke="none" isAnimationActive={false}>
              {items.map((it) => <Cell key={it.label} fill={toneVar[it.tone]} />)}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-extrabold">{total}</span>
          <span className="text-[10px] text-muted">{totalLabel}</span>
        </div>
      </div>
      <ul className="min-w-[140px] flex-1 space-y-2">
        {items.map((it) => (
          <li key={it.label}>
            {onSelect ? (
              <button type="button" onClick={() => onSelect(it)} className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-2.5 rounded-lg px-2 py-0.5 text-left text-sm hover:bg-hover">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: toneVar[it.tone] }} />
                <span className="flex-1">{it.label}</span>
                <span className="font-bold">{it.value}</span>
              </button>
            ) : (
              <span className="flex items-center gap-2.5 text-sm">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: toneVar[it.tone] }} />
                <span className="flex-1">{it.label}</span>
                <span className="font-bold">{it.value}</span>
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
