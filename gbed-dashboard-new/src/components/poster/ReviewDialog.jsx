import { Check, Copy, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { themeById } from '../../data/planner'
import { ChannelChip } from '../ui/Chip'
import Modal from '../ui/Modal'

const iconButton = 'rounded-lg p-1.5 text-muted hover:bg-hover hover:text-text'

function Row({ post, own, onReview, onEdit, onDelete }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    await navigator.clipboard?.writeText(post.text)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    <li className="flex flex-wrap items-start gap-4 py-3">
      <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: themeById[post.theme]?.color || 'var(--color-line)' }} />
      <div className="min-w-0 flex-1 basis-48">
        <p className="break-words text-sm font-bold">{post.title}</p>
        {post.ownerName && !own && <p className="text-xs text-muted">By {post.ownerName}</p>}
        <p className="line-clamp-2 whitespace-pre-line text-xs text-muted">{post.text}</p>
      </div>
      <div className="flex gap-1">{post.channels.map((c) => <ChannelChip key={c} id={c} />)}</div>
      <div className="flex items-center gap-1">
        {post.status === 'pending' && (
          <>
            <button type="button" onClick={onReview} className="rounded-ui bg-brand px-3 py-1.5 text-xs font-bold text-on-brand hover:bg-brand-hover">Review</button>
            <button type="button" onClick={onEdit} aria-label="Edit post" title="Edit" className={iconButton}><Pencil size={15} /></button>
          </>
        )}
        <button type="button" onClick={copy} aria-label="Copy text" title="Copy text" className={iconButton}>{copied ? <Check size={15} className="text-good" /> : <Copy size={15} />}</button>
        <button type="button" onClick={onDelete} aria-label="Delete post" title="Delete" className="rounded-lg p-1.5 text-muted hover:bg-danger-bg hover:text-danger"><Trash2 size={15} /></button>
      </div>
    </li>
  )
}

// Admins only: posts sent for approval, and ones LinkedIn gave no clear answer for
export default function ReviewDialog({ waiting, unclear, user, onReview, onEdit, onDelete, onClose }) {
  const rows = (posts) => (
    <ul className="divide-y divide-line">
      {posts.map((p) => <Row key={p.id} post={p} own={p.owner === user.email} onReview={() => onReview(p)} onEdit={() => onEdit(p)} onDelete={() => onDelete(p)} />)}
    </ul>
  )
  return (
    <Modal title="Posts that need you" onClose={onClose} wide>
      <div className="space-y-6 px-6 py-5">
        {!waiting.length && !unclear.length && <p className="py-6 text-center text-sm text-muted">All caught up.</p>}
        {waiting.length > 0 && <section><h3 className="font-bold">Waiting for your approval</h3>{rows(waiting)}</section>}
        {unclear.length > 0 && (
          <section>
            <h3 className="font-bold">Check these on LinkedIn</h3>
            <p className="mt-1 text-sm text-muted">Being posted now, or LinkedIn gave no clear answer. Look on LinkedIn first. If a post isn’t there, delete it here and create it again.</p>
            {rows(unclear)}
          </section>
        )}
      </div>
    </Modal>
  )
}
