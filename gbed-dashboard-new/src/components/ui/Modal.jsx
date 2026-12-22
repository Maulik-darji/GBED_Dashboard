import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

// Centered dialog with a dark backdrop. Closes on Escape or backdrop click.
// `width`: a Tailwind max-width, when neither the normal nor the `wide` one fits.
export default function Modal({ title, onClose, children, wide = false, width = wide ? 'max-w-4xl' : 'max-w-lg' }) {
  const box = useRef(null)
  const [before] = useState(() => document.activeElement) // what opened it
  // Focus moves into the dialog, and back to what opened it afterwards
  useEffect(() => {
    const el = box.current
    if (!el.contains(document.activeElement)) el.focus()
    return () => { setTimeout(() => !el.isConnected && before?.focus?.()) }
  }, [before])
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="anim-fade fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onMouseDown={onClose}>
      <div
        ref={box}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        className={`anim-dialog outline-none max-h-[92vh] w-full overflow-y-auto rounded-2xl border border-line bg-card shadow-2xl ${width}`}
      >
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <h2 className="text-lg font-extrabold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-muted hover:bg-hover hover:text-text">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
