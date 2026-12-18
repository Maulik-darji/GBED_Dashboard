import { useEffect, useRef, useState } from 'react'

// open/close state for a dropdown that closes on outside click or Escape.
export default function usePopover() {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false)
    // Capture, and stopped here: Escape closes this menu, not the dialog around it.
    // A dropdown open inside it goes first.
    const onKey = (e) => {
      if (e.key !== 'Escape' || ref.current?.querySelector('[role="combobox"][aria-expanded="true"]')) return
      e.stopPropagation()
      setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [open])

  return { open, setOpen, ref, toggle: () => setOpen((v) => !v) }
}
