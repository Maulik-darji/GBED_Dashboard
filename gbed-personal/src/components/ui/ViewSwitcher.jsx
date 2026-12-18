import clsx from 'clsx'
import { Check, ChevronLeft, ChevronRight, GripVertical, RotateCcw, SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'

// Saved order of view ids; views added later go to the end, removed ones are dropped
function loadOrder(key, ids) {
  try {
    const saved = (JSON.parse(localStorage.getItem(key)) || []).filter((id) => ids.includes(id))
    return [...saved, ...ids.filter((id) => !saved.includes(id))]
  } catch {
    return ids
  }
}

// Buttons for switching views (List, Gallery, Table...). Their order can be changed:
// drag a button to a new place, or click the arrange button and use the arrows.
// The order is saved in this browser under `orderKey`.
export default function ViewSwitcher({ views, value, onChange, orderKey, showLabels = 'always' }) {
  const ids = views.map((v) => v.id)
  const [order, setOrder] = useState(() => loadOrder(orderKey, ids))
  const [arranging, setArranging] = useState(false)
  const [dragging, setDragging] = useState(null)
  const [over, setOver] = useState(null)

  const save = (next) => {
    setOrder(next)
    localStorage.setItem(orderKey, JSON.stringify(next))
  }
  const moveTo = (id, index) => {
    const rest = order.filter((x) => x !== id)
    rest.splice(Math.max(0, Math.min(index, rest.length)), 0, id)
    save(rest)
  }
  const shift = (id, dir) => moveTo(id, order.indexOf(id) + dir)
  const isDefault = order.join() === ids.join()

  return (
    <div className="flex items-center gap-1.5">
      <div
        role="radiogroup"
        aria-label="View"
        className={clsx('flex gap-1 rounded-ui border bg-card p-1 transition', arranging ? 'border-brand' : 'border-line')}
      >
        {order.map((id, i) => {
          const { label, icon: Icon } = views.find((v) => v.id === id)
          return (
            <div
              key={id}
              draggable
              onDragStart={(e) => { setDragging(id); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', id) }}
              onDragOver={(e) => { e.preventDefault(); setOver(id) }}
              onDragLeave={() => setOver((o) => (o === id ? null : o))}
              onDrop={(e) => { e.preventDefault(); const from = e.dataTransfer.getData('text/plain') || dragging; if (ids.includes(from) && from !== id) moveTo(from, i); setDragging(null); setOver(null) }}
              onDragEnd={() => { setDragging(null); setOver(null) }}
              className={clsx(
                'flex items-center rounded-lg transition',
                dragging === id && 'opacity-40',
                over === id && dragging && dragging !== id && 'ring-2 ring-brand',
                arranging && 'cursor-grab bg-hover/60',
              )}
            >
              {arranging && (
                <button type="button" onClick={() => shift(id, -1)} disabled={i === 0} aria-label={`Move ${label} left`} className="rounded p-0.5 text-muted hover:text-text disabled:opacity-25">
                  <ChevronLeft size={13} />
                </button>
              )}
              <button
                type="button"
                role="radio"
                aria-checked={value === id}
                onClick={() => !arranging && onChange(id)}
                title={arranging ? 'Drag to move' : `${label} view · drag to move`}
                className={clsx(
                  'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition',
                  value === id ? 'bg-hover text-text' : 'text-muted hover:text-text',
                  arranging && 'px-1.5',
                )}
              >
                {arranging ? <GripVertical size={13} className="text-muted" /> : <Icon size={14} />}
                <span className={clsx(showLabels === 'sm' && 'hidden sm:inline')}>{label}</span>
              </button>
              {arranging && (
                <button type="button" onClick={() => shift(id, 1)} disabled={i === order.length - 1} aria-label={`Move ${label} right`} className="rounded p-0.5 text-muted hover:text-text disabled:opacity-25">
                  <ChevronRight size={13} />
                </button>
              )}
            </div>
          )
        })}
      </div>

      {arranging && !isDefault && (
        <button type="button" onClick={() => save(ids)} title="Reset to the original order" aria-label="Reset view order"
          className="flex h-9 w-9 items-center justify-center rounded-ui border border-line text-muted hover:text-text">
          <RotateCcw size={14} />
        </button>
      )}
      <button
        type="button"
        onClick={() => setArranging((a) => !a)}
        title={arranging ? 'Done arranging' : 'Rearrange views'}
        aria-label={arranging ? 'Done arranging views' : 'Rearrange views'}
        aria-pressed={arranging}
        className={clsx(
          'flex h-9 w-9 items-center justify-center rounded-ui border transition',
          arranging ? 'border-brand bg-brand text-on-brand' : 'border-line text-muted hover:text-text',
        )}
      >
        {arranging ? <Check size={15} /> : <SlidersHorizontal size={14} />}
      </button>
    </div>
  )
}
