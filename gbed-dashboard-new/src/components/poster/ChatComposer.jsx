import clsx from 'clsx'
import { ArrowUp, Globe, Square } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import { channels } from '../../config/platforms'
import BrandLogo from '../ui/BrandLogo'
import SelectMenu from '../ui/SelectMenu'

// The message box at the bottom of AI Poster. Enter sends, Shift + Enter makes
// a new line. The choices for the post sit under the text.
//   search   null hides it (a change to a draft does not search the web)
export default function ChatComposer({ value, onChange, onSend, onStop, writing, placeholder, theme, tone, picked, onToggleChannel, search }) {
  const box = useRef(null)
  // Grows with its text
  useLayoutEffect(() => {
    box.current.style.height = 'auto'
    box.current.style.height = `${Math.min(box.current.scrollHeight, 200)}px`
  }, [value])
  const ready = value.trim().length >= 3
  const pill = 'rounded-full border-transparent bg-transparent font-semibold hover:bg-hover'

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); if (ready && !writing) onSend() }}
      className="rounded-[26px] border border-line bg-card p-2.5 shadow-[0_6px_24px_-10px_rgba(22,19,15,0.25)] transition focus-within:border-muted/50"
    >
      <textarea
        ref={box}
        autoFocus
        rows={1}
        value={value}
        maxLength={500}
        aria-label="Message"
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          // isComposing: Enter that only confirms a word in Hindi / Gujarati typing
          if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
          e.preventDefault()
          e.currentTarget.form.requestSubmit()
        }}
        className="block w-full resize-none bg-transparent px-3 py-2 text-base leading-relaxed outline-none placeholder:text-muted"
      />
      <div className="mt-1 flex items-end gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
          <div role="group" aria-label="Post to" className="flex items-center gap-0.5">
            {channels.map((c) => (
              <button key={c.id} type="button" onClick={() => onToggleChannel(c.id)} aria-pressed={picked.includes(c.id)} aria-label={c.name} title={`Post to ${c.name}`}
                className={clsx('flex h-8 w-8 items-center justify-center rounded-full border', picked.includes(c.id) ? 'border-brand bg-brand/10' : 'border-transparent opacity-40 grayscale hover:bg-hover hover:opacity-80')}>
                <BrandLogo id={c.id} size={16} title={c.name} />
              </button>
            ))}
          </div>
          {search && (
            <button type="button" onClick={() => search.onChange(!search.on)} aria-pressed={search.on} title="Search the web first: slower, but uses real facts"
              className={clsx('flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold', search.on ? 'bg-brand/12 text-brand-hover' : 'text-muted hover:bg-hover')}>
              <Globe size={14} /> Search
            </button>
          )}
          <SelectMenu size="sm" ariaLabel="Tone" value={tone.value} options={tone.options} onChange={tone.onChange} className={pill} />
          <SelectMenu size="sm" ariaLabel="Theme" value={theme.value} options={theme.options} onChange={theme.onChange} className={`max-w-44 ${pill}`} />
        </div>
        {writing ? (
          <button type="button" onClick={onStop} aria-label="Stop" title="Stop" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-text text-page hover:opacity-80"><Square size={13} fill="currentColor" /></button>
        ) : (
          <button type="submit" disabled={!ready} aria-label="Send" title="Send" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand text-on-brand hover:bg-brand-hover disabled:bg-hover disabled:text-muted"><ArrowUp size={18} /></button>
        )}
      </div>
    </form>
  )
}
