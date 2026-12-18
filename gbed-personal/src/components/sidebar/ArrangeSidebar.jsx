import clsx from 'clsx'
import { ArrowDown, ArrowUp, Bell, EyeOff, GripVertical, Lock, Type, Layers, MoveVertical, Plus, RotateCcw, UserRound, Building2 } from 'lucide-react'
import { useState } from 'react'
import { navItems } from '../../config/navigation'
import { useAuthStore } from '../../store/authStore'
import { isFixed, partLabels, useSidebarLayout, ZONES } from '../../store/sidebarLayoutStore'

const partIcons = {
  platform: Layers, company: Building2, 'title:ai': Type, gap: MoveVertical,
  create: Plus, notifications: Bell, user: UserRound,
}

const zoneHints = {
  top: 'Stays at the top',
  middle: 'Scrolls, fills the free space',
  bottom: 'Stays at the bottom',
}

// Shown in place of the sidebar while rearranging: drag a part (or use the arrows)
// to move it within an area or into another area. Saved straight away.
export default function ArrangeSidebar() {
  const { layout, move, step, reset, setEditing } = useSidebarLayout()
  const canOpen = useAuthStore((s) => s.canOpen)
  useAuthStore((s) => s.user?.pages)
  const [dragging, setDragging] = useState(null)
  const [target, setTarget] = useState(null) // { zone, index } where it would land

  const info = (id) => {
    const page = navItems.find((i) => i.key === id)
    if (page) return { label: page.label, Icon: page.icon, hidden: !canOpen(id) }
    return { label: partLabels[id], Icon: partIcons[id], hidden: id === 'create' && !canOpen('poster') }
  }

  const overRow = (e, zone, index) => {
    e.preventDefault()
    e.stopPropagation()
    const box = e.currentTarget.getBoundingClientRect()
    const after = e.clientY > box.top + box.height / 2
    const next = index + (after ? 1 : 0)
    setTarget((t) => (t?.zone === zone && t.index === next ? t : { zone, index: next })) // skip re-render if unchanged
  }
  const drop = (e) => {
    e.preventDefault()
    if (dragging && target) move(dragging, target.zone, target.index)
    setDragging(null)
    setTarget(null)
  }
  // Where the dragged part would land, drawn as a line on a row's edge.
  // (A separate line element would push rows down and make them jump while dragging.)
  const edge = (zone, i) => {
    if (!dragging || target?.zone !== zone) return null
    if (target.index === i) return 'before'
    if (target.index === layout[zone].length && i === layout[zone].length - 1) return 'after'
    return null
  }

  // Already at the very top / bottom? (an empty area above or below still counts as a place to go)
  const first = layout[ZONES[0].id].find((p) => !isFixed(p))
  const last = layout[ZONES.at(-1).id].findLast((p) => !isFixed(p))

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Slim header */}
      <div className="flex items-center justify-between border-b border-line px-4 pb-3">
        <div>
          <p className="text-sm font-bold">Edit sidebar</p>
          <p className="text-[11px] text-muted">Drag items to reorder · headings stay fixed</p>
        </div>
        <button type="button" onClick={() => setEditing(false)} className="rounded-lg bg-text px-3 py-1.5 text-xs font-bold text-page transition hover:opacity-85">
          Done
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-3 py-3">
        {ZONES.map(({ id: zone, label }) => (
          <section
            key={zone}
            onDragOver={(e) => {
              e.preventDefault()
              const end = layout[zone].length
              setTarget((t) => (t?.zone === zone && t.index === end ? t : { zone, index: end }))
            }}
            onDrop={drop}
            className="rounded-lg"
          >
            <p onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); setTarget((t) => (t?.zone === zone && t.index === 0 ? t : { zone, index: 0 })) }} className="mb-1 px-2 font-mono text-[10px] uppercase tracking-wider text-muted" title={zoneHints[zone]}>{label}</p>
            {layout[zone].map((part, i) => {
              const { label: name, Icon, hidden } = info(part)
              // Headings and spacing stay put, shown as they look in the sidebar
              if (isFixed(part)) {
                return (
                  <div key={part} onDragOver={(e) => overRow(e, zone, i)} onDrop={drop}
                    title="Fixed: headings and spacing stay in place"
                    className={clsx('group flex items-center justify-between px-2',
                      part === 'gap' ? 'h-3' : 'h-7 pt-1',
                      edge(zone, i) === 'before' && 'shadow-[inset_0_2px_0_var(--brand)]')}>
                    {part === 'gap'
                      ? <span className="sr-only">Empty space (fixed)</span>
                      : <span className="font-mono text-[10px] uppercase tracking-wider text-muted">AI Center</span>}
                    {part !== 'gap' && <Lock size={11} className="text-muted opacity-0 transition group-hover:opacity-100" aria-hidden />}
                  </div>
                )
              }
              return (
                <div key={part}>
                  <div
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = 'move'
                      setDragging(part)
                    }}
                    onDragEnd={() => {
                      setDragging(null)
                      setTarget(null)
                    }}
                    onDragOver={(e) => overRow(e, zone, i)}
                    onDrop={drop}
                    className={clsx(
                      'group relative flex h-9 cursor-grab select-none items-center gap-2.5 rounded-lg px-2 text-[13.5px] font-medium hover:bg-hover active:cursor-grabbing',
                      dragging === part && 'opacity-40',
                      edge(zone, i) === 'before' && 'shadow-[inset_0_2px_0_var(--brand)]',
                      edge(zone, i) === 'after' && 'shadow-[inset_0_-2px_0_var(--brand)]',
                      dragging && 'hover:bg-transparent',
                      hidden ? 'text-muted/70' : 'text-text',
                    )}
                  >
                    <GripVertical size={13} className="-ml-0.5 shrink-0 text-muted/50 transition group-hover:text-muted" />
                    <Icon size={16} className="shrink-0 text-muted" />
                    <span className="min-w-0 flex-1 truncate" title={hidden ? 'Your role can’t see this, so it’s hidden' : undefined}>
                      {name}
                    </span>
                    {hidden && <EyeOff size={13} className="shrink-0 text-muted" aria-label="Hidden for your role" />}
                    {/* Arrows only on hover / keyboard focus, for people who don't drag */}
                    <span className={clsx('flex items-center opacity-0 group-focus-within:opacity-100', !dragging && 'group-hover:opacity-100')}>
                      <button type="button" onClick={() => step(part, -1)} disabled={part === first} aria-label={`Move ${name} up`}
                        className="no-press rounded p-1 text-muted hover:bg-card hover:text-text disabled:opacity-25">
                        <ArrowUp size={13} />
                      </button>
                      <button type="button" onClick={() => step(part, 1)} disabled={part === last} aria-label={`Move ${name} down`}
                        className="no-press rounded p-1 text-muted hover:bg-card hover:text-text disabled:opacity-25">
                        <ArrowDown size={13} />
                      </button>
                    </span>
                  </div>
                </div>
              )
            })}
            {!layout[zone].length && <p className="mx-2 rounded-lg border border-dashed border-line py-2 text-center text-xs text-muted">Drop here</p>}
          </section>
        ))}
      </div>

      <div className="border-t border-line px-4 pt-3">
        <button type="button" onClick={reset} className="flex items-center gap-1.5 text-xs font-semibold text-muted transition hover:text-text">
          <RotateCcw size={12} /> Reset to default
        </button>
      </div>
    </div>
  )
}
