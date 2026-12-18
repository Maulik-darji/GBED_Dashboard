import { Brain, ChevronRight, FileText, Loader2, Search } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

const icons = { step: ChevronRight, thought: Brain, search: Search, page: FileText }
const labels = { search: 'Searched: ', page: 'Read: ' }

// What the AI is doing, line by line, as the server reports it: its steps, its
// own reasoning, the searches it runs and the pages it opens.
//   onPlace   told where someone scrolled up to read, or null at the bottom
//   startAt   opens the finished list at that place, instead of folded
export default function AiActivity({ lines, running, onPlace, startAt = null }) {
  const box = useRef(null)
  const [open, setOpen] = useState(running || startAt !== null) // folded once the answer is there
  // Follows new lines only while at the bottom: scroll up to read and it stays there
  const follow = useRef(startAt === null)
  useEffect(() => { if (box.current && startAt !== null) box.current.scrollTop = startAt }, [startAt])
  const onScroll = (e) => {
    const { scrollHeight, scrollTop, clientHeight } = e.currentTarget
    follow.current = scrollHeight - scrollTop - clientHeight < 24
    onPlace?.(follow.current ? null : scrollTop)
  }
  useEffect(() => { if (box.current && follow.current) box.current.scrollTop = box.current.scrollHeight }, [lines, open])
  if (!lines.length && !running) return null

  return (
    <div className="rounded-ui border border-line bg-page text-xs">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-2 px-3 py-2 font-bold">
        {running ? <Loader2 size={13} className="animate-spin text-brand" /> : <ChevronRight size={13} className={open ? 'rotate-90' : ''} />}
        AI activity
      </button>
      {open && (
        <ol ref={box} onScroll={onScroll} aria-live="polite" className="max-h-64 space-y-1.5 overflow-y-auto border-t border-line px-3 py-2 font-mono text-[11px] leading-relaxed">
          {lines.map((l, i) => {
            const Icon = icons[l.kind] || ChevronRight
            return (
              <li key={i} className="flex gap-2">
                <span className="w-10 shrink-0 text-right text-muted">{l.at.toFixed(1)}s</span>
                <Icon size={12} className="mt-0.5 shrink-0 text-brand" />
                <span className={l.kind === 'thought' ? 'min-w-0 break-words text-muted' : 'min-w-0 break-words'}>
                  {labels[l.kind]}
                  {l.kind === 'page' ? <a href={l.text} target="_blank" rel="noopener noreferrer" className="text-brand underline">{l.text}</a> : l.text}
                </span>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
