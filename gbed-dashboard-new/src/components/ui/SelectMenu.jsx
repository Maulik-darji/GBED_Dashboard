import clsx from 'clsx'
import { Check, ChevronDown } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

const ITEM_HEIGHT = 40 // px per option, for deciding whether the menu fits below

// The dashboard's dropdown, used instead of the browser's own <select> (whose
// menu on a Mac is see-through and drawn over the page). The menu is nearly
// solid with a light blur, drawn on <body> so a dialog or table can't cut it
// off, and opens upward when there isn't room below.
// options: [{ value, label, disabled? }]   size: "md" (forms) or "sm" (rows, tables)
// className sets the width, e.g. "w-full" or "w-40".
export default function SelectMenu({ value, options, onChange, placeholder = 'Choose…', id, ariaLabel, invalid = false, size = 'md', className }) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [pos, setPos] = useState(null)
  const buttonRef = useRef(null)
  const menuRef = useRef(null)
  const listId = useId()
  const current = options.find((o) => o.value === value)

  const place = () => {
    const r = buttonRef.current?.getBoundingClientRect()
    if (!r) return
    const height = Math.min(options.length * ITEM_HEIGHT + 10, 288)
    const below = window.innerHeight - r.bottom
    const up = below < height + 12 && r.top > below
    const width = Math.max(r.width, 160)
    // keep it on screen: line up with the right edge when it would spill over
    const left = r.left + width > window.innerWidth - 8 ? Math.max(8, r.right - width) : r.left
    setPos({ left, width, ...(up ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }) })
  }

  const show = () => {
    setActive(Math.max(0, options.findIndex((o) => o.value === value)))
    place()
    buttonRef.current?.focus() // Safari doesn't on a click, and the keys need it
    setOpen(true)
  }
  const pick = (o) => {
    if (o.disabled) return
    onChange(o.value)
    setOpen(false)
    buttonRef.current?.focus()
  }

  // Keep the menu under its field while the page or dialog scrolls; close on outside click
  useLayoutEffect(() => {
    if (!open) return undefined
    const onMove = () => place()
    const onDown = (e) => {
      if (!buttonRef.current?.contains(e.target) && !menuRef.current?.contains(e.target)) setOpen(false)
    }
    window.addEventListener('scroll', onMove, true)
    window.addEventListener('resize', onMove)
    document.addEventListener('mousedown', onDown)
    return () => {
      window.removeEventListener('scroll', onMove, true)
      window.removeEventListener('resize', onMove)
      document.removeEventListener('mousedown', onDown)
    }
  })

  useEffect(() => {
    if (open) menuRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  const onKeyDown = (e) => {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault()
        show()
      }
      return
    }
    const last = options.length - 1
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation() // close the menu only, not the dialog around it
      setOpen(false)
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => (i >= last ? 0 : i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => (i <= 0 ? last : i - 1))
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault()
      setActive(e.key === 'Home' ? 0 : last)
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      if (options[active]) pick(options[active])
    } else if (e.key === 'Tab') {
      setOpen(false)
    }
  }

  return (
    <>
      <button
        ref={buttonRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
        className={clsx(
          'flex items-center gap-2 rounded-ui border bg-page text-left outline-none transition',
          size === 'sm' ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2.5 text-sm',
          open ? 'border-brand ring-1 ring-brand' : invalid ? 'border-danger' : 'border-line hover:border-muted focus:border-brand',
          className,
        )}
      >
        <span className={clsx('min-w-0 flex-1 truncate', !current && 'text-muted')}>{current ? current.label : placeholder}</span>
        <ChevronDown size={size === 'sm' ? 13 : 16} className={clsx('shrink-0 text-muted transition', open && 'rotate-180 text-brand')} />
      </button>

      {open && pos && createPortal(
        <ul
          ref={menuRef}
          id={listId}
          role="listbox"
          aria-label={ariaLabel}
          style={{ position: 'fixed', left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom }}
          // a click in the menu must not count as "outside" for a popover or dialog around the field
          onMouseDown={(e) => { e.preventDefault(); e.stopPropagation() }}
          className="anim-pop z-[60] max-h-72 overflow-y-auto rounded-xl border border-line bg-card/95 p-1 shadow-[0_16px_40px_-12px_rgba(22,19,15,0.35)] backdrop-blur-md"
        >
          {options.map((o, i) => {
            const selected = o.value === value
            return (
              <li
                key={o.value}
                id={`${listId}-${i}`}
                data-index={i}
                role="option"
                aria-selected={selected}
                aria-disabled={o.disabled || undefined}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(o)}
                className={clsx(
                  'flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors',
                  o.disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer',
                  i === active ? 'bg-brand/12 text-text' : 'text-text/90',
                  selected && 'font-semibold',
                )}
              >
                <span className="min-w-0 flex-1 truncate">{o.label}</span>
                {selected && <Check size={15} className="shrink-0 text-brand" />}
              </li>
            )
          })}
        </ul>,
        document.body,
      )}
    </>
  )
}
