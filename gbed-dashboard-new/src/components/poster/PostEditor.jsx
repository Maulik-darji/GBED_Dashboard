import { useLayoutEffect, useRef } from 'react'

// A post as a text box that grows with what is in it
export default function PostEditor({ value, onChange, onDone, label = 'Post text' }) {
  const box = useRef(null)
  useLayoutEffect(() => {
    box.current.style.height = 'auto'
    box.current.style.height = `${box.current.scrollHeight + 2}px`
  }, [value])
  return (
    <div>
      <textarea ref={box} autoFocus value={value} maxLength={5000} rows={4} aria-label={label} placeholder="Write your post here." onChange={(e) => onChange(e.target.value)}
        className="block w-full resize-none overflow-hidden rounded-2xl border border-line bg-card px-4 py-3 text-[15px] leading-relaxed outline-none focus:border-brand" />
      <button type="button" onClick={onDone} className="mt-2 rounded-full bg-text px-4 py-1.5 text-xs font-bold text-page hover:opacity-80">Done</button>
    </div>
  )
}
