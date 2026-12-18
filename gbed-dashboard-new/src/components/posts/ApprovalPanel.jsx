import clsx from 'clsx'
import { BellRing, CalendarClock, CheckCircle2, MessageSquareText, RotateCcw, Send, UserCheck, XCircle } from 'lucide-react'
import { useState } from 'react'
import { useDirectoryStore } from '../../store/directoryStore'
import { useCanApprove } from '../../hooks/useApprovals'
import { authorFor, isWaiting } from '../../services/postInsights'
import { useApprovalStore } from '../../store/approvalStore'
import { useAuthStore } from '../../store/authStore'
import { dayLabel, timeAgo, timeLabel, todayISO } from '../../utils/date'
import { Card, CardHeader } from '../ui/Card'
import { DateTimePicker } from '../ui/DateTimePicker'
import Modal from '../ui/Modal'

const reasons = ['Caption needs changes', 'Picture is not right', 'Wrong time to post', 'Not on brand']
const area = 'w-full rounded-ui border border-line bg-page px-3 py-2 text-sm outline-none focus:border-brand'

// Feedback for the writer; the post goes back to Draft until they resend it
export function RejectDialog({ post, onClose, onDone }) {
  const [reason, setReason] = useState('')
  const user = useAuthStore((s) => s.user)
  const reject = useApprovalStore((s) => s.reject)
  const submit = (e) => {
    e.preventDefault()
    if (!reason.trim()) return
    reject(post, user, authorFor(post), reason.trim())
    onDone?.()
    onClose()
  }
  return (
    <Modal title="Request changes" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4 p-6">
        <p className="text-sm text-muted">“{post.title}” goes back to Draft. {authorFor(post).name} gets your feedback as a notification, makes the changes and resends it for approval.</p>
        <div className="flex flex-wrap gap-1.5">
          {reasons.map((r) => (
            <button key={r} type="button" onClick={() => setReason(r)}
              className={clsx('rounded-full border px-3 py-1 text-xs font-semibold transition', reason === r ? 'border-brand bg-brand/10 text-brand' : 'border-line text-muted hover:text-text')}>
              {r}
            </button>
          ))}
        </div>
        <label className="block">
          <span className="mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-wider text-muted">Feedback</span>
          <textarea autoFocus value={reason} onChange={(e) => setReason(e.target.value)} rows={3} placeholder="e.g. Use the photo with the safety helmets and add the project name" className={area} />
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-ui border border-line px-4 py-2 text-sm font-semibold">Cancel</button>
          <button type="submit" disabled={!reason.trim()} className="rounded-ui bg-danger px-4 py-2 text-sm font-bold text-white disabled:opacity-40">Send feedback</button>
        </div>
      </form>
    </Modal>
  )
}

// Feedback without changing the status: the writer is notified and the post keeps waiting
export function FeedbackDialog({ post, onClose, onDone }) {
  const [text, setText] = useState('')
  const user = useAuthStore((s) => s.user)
  const addFeedback = useApprovalStore((s) => s.addFeedback)
  const history = useApprovalStore((s) => s.threads[post.id]) || []
  const author = authorFor(post)
  const send = (e) => {
    e.preventDefault()
    if (!text.trim()) return
    addFeedback(post, user, text.trim(), author.email)
    onDone?.()
    onClose()
  }
  return (
    <Modal title="Add feedback" onClose={onClose}>
      <form onSubmit={send} className="space-y-4 p-6">
        <p className="text-sm text-muted">
          For <b className="text-text">{author.name}</b> on “{post.title}”. They get it in their notifications; the post stays waiting for approval.
          To send it back to Draft instead, use Request changes.
        </p>
        {history.length > 0 && (
          <div className="max-h-40 space-y-2 overflow-y-auto rounded-ui bg-hover/60 p-3">
            {history.filter((t) => t.text && t.kind !== 'rescheduled').map((t) => (
              <p key={t.id} className="text-xs"><b>{t.byName}</b> <span className="text-muted">· {timeAgo(t.at)}</span><br />{t.text}</p>
            ))}
          </div>
        )}
        <label className="block">
          <span className="mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-wider text-muted">Feedback</span>
          <textarea autoFocus value={text} onChange={(e) => setText(e.target.value)} rows={3} className={area}
            placeholder="e.g. Looks good, but mention the site name in the first line" />
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-ui border border-line px-4 py-2 text-sm font-semibold">Cancel</button>
          <button type="submit" disabled={!text.trim()} className="rounded-ui bg-brand px-4 py-2 text-sm font-bold text-on-brand hover:bg-brand-hover disabled:opacity-40">
            Send to {author.name}
          </button>
        </div>
      </form>
    </Modal>
  )
}

const kinds = {
  submitted: [Send, 'text-info', 'sent it for approval'],
  resubmitted: [RotateCcw, 'text-info', 'made the changes and resent it'],
  changes: [XCircle, 'text-danger', 'asked for changes'],
  feedback: [MessageSquareText, 'text-muted', 'added feedback'],
  approved: [CheckCircle2, 'text-good', 'approved it'],
  posted: [Send, 'text-good', 'posted it'],
  rescheduled: [CalendarClock, 'text-muted', 'changed the posting time'],
}

// Feedback and history of one post, oldest first
function Thread({ items }) {
  if (!items?.length) return null
  return (
    <ol className="mt-4 space-y-3 border-l-2 border-line pl-4">
      {items.map((t) => {
        const [Icon, tone, verb] = kinds[t.kind] || kinds.feedback
        const text = t.kind === 'rescheduled' ? `${dayLabel(t.text.split(' ')[0])} at ${timeLabel(t.text.split(' ')[1])}` : t.text
        return (
          <li key={t.id} className="relative">
            <span className="absolute -left-[27px] top-0 flex h-5 w-5 items-center justify-center rounded-full bg-card"><Icon size={14} className={tone} /></span>
            <p className="text-xs text-muted"><b className="text-text">{t.byName}</b> {verb} · {timeAgo(t.at)}</p>
            {text && <p className={clsx('mt-1 rounded-ui px-3 py-2 text-sm', t.kind === 'changes' ? 'bg-danger/10' : 'bg-hover')}>{text}</p>}
          </li>
        )
      })}
    </ol>
  )
}

// Approval box on a post page: who wrote it, who approves it, when it goes out,
// the feedback thread, and the buttons for whoever is looking.
export default function ApprovalPanel({ post }) {
  const user = useAuthStore((s) => s.user)
  const { approverFor, approve, submit, remind, addFeedback, reschedule, events, threads } = useApprovalStore()
  const users = useDirectoryStore((s) => s.people)
  const canApprove = useCanApprove()(post)
  const [rejecting, setRejecting] = useState(false)
  const [message, setMessage] = useState('')
  const [text, setText] = useState('')
  const [late, setLate] = useState(false) // picked a time that has passed

  const author = authorFor(post)
  const approver = users.find((u) => u.email === approverFor(post.company))
  const isApprover = user?.email === approver?.email
  const thread = threads[post.id]
  const lastAsk = [...(thread || [])].reverse().find((t) => t.kind === 'changes')
  const waiting = isWaiting(post) // sent, waiting for the approver
  const writing = post.status === 'Draft' && !waiting // still with the writer
  const sentBack = writing && lastAsk
  // One reminder per approval request: allowed again once the post is resent
  const reminded = events.some((e) => e.kind === 'reminder' && e.postId === post.id && e.at > (post.decision?.at || ''))
  const editable = post.status === 'Draft' && (canApprove || user?.email === author.email || user?.role === 'team')
  // Feedback goes to the other side: approver -> writer, writer -> approver
  const other = waiting && canApprove ? author : approver

  const btn = 'flex items-center justify-center gap-1.5 rounded-ui px-4 py-2.5 text-sm font-bold transition'
  const person = (Icon, label, u) => (
    <li className="flex items-center gap-3">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-hover text-xs font-bold">{u?.name?.[0] || '?'}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold">{u?.name || 'Not set'}{u?.email === user?.email && <span className="ml-1.5 text-xs font-normal text-muted">(you)</span>}</span>
        <span className="flex items-center gap-1 text-xs text-muted"><Icon size={12} /> {label}</span>
      </span>
    </li>
  )
  const flash = (m) => { setMessage(m); setText('') }

  return (
    <Card>
      <CardHeader title="Approval" note={waiting ? post.timing : undefined} />
      <ul className="grid gap-3 sm:grid-cols-2">
        {person(Send, 'Responsible for posting', author)}
        {person(UserCheck, 'Approver', approver)}
      </ul>

      {editable && (
        <div className="mt-4">
          <DateTimePicker label="Goes out on" date={post.date} time={post.time} min={todayISO()}
            onChange={(when) => { if (when.date === post.date && when.time === post.time) return; const passed = new Date(`${when.date}T${when.time}`) < new Date(); setLate(passed); if (passed) return; reschedule(post, user, when, other?.email !== user?.email ? other?.email : null); setMessage('Posting time updated.') }} />
          {late && <p role="alert" className="mt-1.5 text-sm text-danger">That time has already passed. Pick a later one.</p>}
        </div>
      )}

      {sentBack && (
        <div className="mt-4 rounded-ui border border-danger/40 bg-danger/5 p-3 text-sm">
          <p className="flex items-center gap-1.5 font-bold text-danger"><XCircle size={15} /> {lastAsk.byName} asked for changes</p>
          <p className="mt-1">“{lastAsk.text}”</p>
          <p className="mt-1 text-xs text-muted">Make the changes, then resend it below.</p>
        </div>
      )}

      {/* The latest ask is shown above, so leave it out of the history */}
      <Thread items={sentBack ? thread.filter((t) => t !== lastAsk) : thread} />
      {message && <p className="anim-fade mt-3 text-sm font-semibold text-good">{message}</p>}

      {/* Actions */}
      {waiting && canApprove && (
        <>
          {!isApprover && <p className="mt-4 text-xs text-muted">You are not this company’s approver, but as an admin you can decide.</p>}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => approve(post, user, author, text.trim())} className={clsx(btn, 'bg-good text-white hover:opacity-90')}>
              <CheckCircle2 size={16} /> Approve
            </button>
            <button type="button" onClick={() => setRejecting(true)} className={clsx(btn, 'border border-danger/50 text-danger hover:bg-danger/10')}>
              <XCircle size={16} /> Request changes
            </button>
          </div>
        </>
      )}
      {waiting && !canApprove && (
        <button type="button" disabled={reminded || !approver} onClick={() => { remind(post, user, approver.email); setMessage(`Reminder sent to ${approver.name}.`) }}
          className={clsx(btn, 'mt-4 w-full border border-line hover:border-brand disabled:opacity-50')}>
          <BellRing size={16} /> {reminded ? 'Reminder sent' : `Remind ${approver?.name || 'the approver'}`}
        </button>
      )}

      {/* Feedback box, or "what I changed" when resending */}
      {(writing || (waiting && other?.email !== user?.email)) && (
        <div className="mt-4 border-t border-line pt-4">
          <label className="block">
            <span className="mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-wider text-muted">
              {writing ? (sentBack ? 'What did you change?' : 'Note for the approver (optional)') : 'Feedback'}
            </span>
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} className={area}
              placeholder={writing
                ? (sentBack ? 'e.g. Swapped the photo and added the project name' : 'Anything the approver should know')
                : `Write feedback for ${other?.name}…`} />
          </label>
          {writing ? (
            <button type="button" disabled={sentBack && !text.trim()} onClick={() => { submit(post, user, text.trim()); flash('') }}
              className={clsx(btn, 'mt-2 w-full bg-brand text-on-brand hover:bg-brand-hover disabled:opacity-40')}>
              {sentBack ? <><RotateCcw size={16} /> Resend for approval</> : <><Send size={16} /> Send for approval</>}
            </button>
          ) : (
            <button type="button" disabled={!text.trim()} onClick={() => { addFeedback(post, user, text.trim(), other?.email); flash(`Feedback sent to ${other?.name}.`) }}
              className={clsx(btn, 'mt-2 w-full border border-line hover:border-brand disabled:opacity-40')}>
              <MessageSquareText size={16} /> Send feedback to {other?.name}
            </button>
          )}
          <p className="mt-2 text-xs text-muted">{other?.name} gets a notification in the bell straight away.</p>
        </div>
      )}

      {rejecting && <RejectDialog post={post} onClose={() => setRejecting(false)} />}
    </Card>
  )
}
