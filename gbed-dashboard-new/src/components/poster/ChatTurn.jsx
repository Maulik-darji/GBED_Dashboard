import clsx from 'clsx'
import { Check, Copy, History, ImageIcon, Pencil, RotateCcw, Type, Video } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import AiActivity from './AiActivity'
import Facts from './Facts'
import PatelAiMark from './PatelAiMark'
import PostEditor from './PostEditor'

const iconButton = 'rounded-lg p-1.5 text-muted hover:bg-hover hover:text-text disabled:opacity-40'

// What the person typed: a bubble on the right. Dark text, as white is hard to read on the orange
export function Ask({ children }) {
  return (
    <div className="flex justify-end">
      <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-[22px] rounded-br-md bg-brand px-5 py-2.5 text-[15px] font-semibold leading-relaxed text-text sm:max-w-[70%]">{children}</p>
    </div>
  )
}

// A sent message being changed. Enter sends it again, Esc leaves it as it was.
function AskEditor({ value, last, onSend, onCancel }) {
  const [text, setText] = useState(value)
  const box = useRef(null)
  useLayoutEffect(() => {
    box.current.style.height = 'auto'
    box.current.style.height = `${box.current.scrollHeight}px`
  }, [text])
  const ready = text.trim().length >= 3
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (ready) onSend(text.trim()) }} className="rounded-[22px] rounded-br-md border-2 border-brand bg-card p-4">
      <textarea ref={box} autoFocus rows={1} maxLength={500} value={text} aria-label="Edit your message" onChange={(e) => setText(e.target.value)}
        onFocus={(e) => e.target.setSelectionRange(value.length, value.length)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          if (e.key === 'Escape') onCancel()
          if (e.key !== 'Enter' || e.shiftKey) return
          e.preventDefault()
          e.currentTarget.form.requestSubmit()
        }}
        className="block w-full resize-none overflow-hidden bg-transparent px-1 text-[15px] leading-relaxed outline-none" />
      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        {!last && <p className="mr-auto px-1 text-xs text-muted">The messages after this one will be replaced.</p>}
        <button type="button" onClick={onCancel} className="rounded-full border border-line bg-card px-4 py-1.5 text-xs font-bold hover:bg-page">Cancel</button>
        <button type="submit" disabled={!ready} className="rounded-full bg-text px-4 py-1.5 text-xs font-bold text-page hover:opacity-80 disabled:opacity-40">Send</button>
      </div>
    </form>
  )
}

// The answer's place on the left, next to the AI mark
export function Reply({ children }) {
  return (
    <div className="flex gap-3 sm:gap-4">
      <PatelAiMark />
      <div className="min-w-0 flex-1 space-y-3 pt-1">{children}</div>
    </div>
  )
}

// What the AI suggests to show with the post
const mediaKinds = { image: [ImageIcon, 'Add an image'], video: [Video, 'Add a video'], none: [Type, 'No image or video needed'] }
function MediaIdea({ media }) {
  const [Icon, title] = mediaKinds[media.type]
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-line bg-card px-4 py-3">
      <Icon size={18} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-sm font-bold">AI suggestion</p>
        <p className="mt-0.5 break-words text-sm text-muted"><span className="font-bold text-text">{title}:</span> {media.idea}</p>
      </div>
    </div>
  )
}

// One message and its answer. Only the newest draft can be edited; older ones
// can be copied or brought back.
//   latest     this is the draft that gets saved and posted
//   onEdit     (text) => …; missing when it can't be changed
//   last       nothing was said after it
//   onEditAsk  (text) => …: sends the changed message again
//   preview    how the draft looks on each platform, shown instead of its plain text;
//              it has its own copy and edit buttons
//   children   shown under the newest draft: the checks and the save / post buttons
export default function ChatTurn({ turn, latest, last, busy, onEditAsk, onEdit, onRetry, onUse, preview, children }) {
  const [editing, setEditing] = useState(latest && Boolean(onEdit) && !turn.text)
  const [asking, setAsking] = useState(false) // changing the message itself
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    await navigator.clipboard?.writeText(turn.text || turn.reply)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <article className="space-y-6">
      {turn.ask && (asking
        ? <AskEditor value={turn.ask} last={last} onCancel={() => setAsking(false)} onSend={(text) => { setAsking(false); onEditAsk(text) }} />
        : (
          <div>
            <Ask>{turn.ask}</Ask>
            <div className="mt-1 flex justify-end pr-1">
              <button type="button" onClick={() => setAsking(true)} disabled={busy} aria-label="Edit message" title="Edit message" className={iconButton}><Pencil size={14} /></button>
            </div>
          </div>
        ))}
      <Reply>
        {turn.activity?.length > 0 && <AiActivity lines={turn.activity} running={false} startAt={turn.readingAt} />}
        {turn.reply && <p className="whitespace-pre-wrap break-words text-[15px] leading-7">{turn.reply}</p>}
        {turn.draft && (editing && latest && onEdit
          ? <PostEditor value={turn.text} onChange={onEdit} onDone={() => setEditing(false)} />
          : preview || <p className={clsx('whitespace-pre-wrap break-words text-[15px] leading-7', !turn.text && 'text-muted')}>{turn.text || 'This post is empty.'}</p>)}
        {latest && !(preview && turn.medias) && turn.media && mediaKinds[turn.media.type] && <MediaIdea media={turn.media} />}
        {turn.note && <p role={turn.draft ? undefined : 'alert'} className={clsx('text-xs', turn.draft ? 'text-muted' : 'font-semibold text-danger')}>{turn.note}</p>}
        {turn.facts && <Facts facts={turn.facts} />}
        <div className="-ml-1.5 flex items-center gap-0.5">
          {!preview && (turn.text || turn.reply) && <button type="button" onClick={copy} aria-label="Copy text" title="Copy text" className={iconButton}>{copied ? <Check size={15} className="text-good" /> : <Copy size={15} />}</button>}
          {latest && onEdit && !editing && !preview && <button type="button" onClick={() => setEditing(true)} aria-label="Edit text" title="Edit text" className={iconButton}><Pencil size={15} /></button>}
          {onRetry && <button type="button" onClick={onRetry} disabled={busy} aria-label="Try again" title="Try again" className={iconButton}><RotateCcw size={15} /></button>}
          {turn.draft && !latest && <button type="button" onClick={onUse} disabled={busy} aria-label="Use this version" title="Use this version" className={iconButton}><History size={15} /></button>}
        </div>
        {latest && children}
      </Reply>
    </article>
  )
}
