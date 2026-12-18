import { AlertCircle, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { api } from '../../services/api'
import Modal from '../ui/Modal'

// Takes a published post off the Content calendar (api/posts/list.js), for one
// that was deleted on the platform itself. Admins can also delete a post on
// LinkedIn from here, when this site sent it (post.canDelete).
//   onRemoved(id, channel)   channel: only that platform's copy is gone
export default function RemovePostDialog({ post, onRemoved, onClose }) {
  const [busy, setBusy] = useState('') // 'live' | 'list'
  const [error, setError] = useState('')
  const others = post.channels.length > 1

  const remove = async (live) => {
    setBusy(live ? 'live' : 'list')
    setError('')
    try {
      await api('/posts/list', { method: 'POST', body: { action: 'remove', id: post.serverId, live } })
      onRemoved(post.serverId, live ? 'linkedin' : undefined)
      onClose()
    } catch (err) {
      setError(err.message)
      setBusy('')
    }
  }

  return createPortal(
    <Modal title={post.canDelete ? 'Delete this post?' : 'Remove from the calendar?'} onClose={onClose}>
      <div className="space-y-4 p-6">
        <p className="break-words text-sm font-bold">{post.title}</p>
        <div className="space-y-2 text-sm text-muted">
          {post.canDelete && <p><b className="text-text">Delete from LinkedIn</b> takes the live post down, with its likes and comments. This cannot be undone.{others && ' Its copies on other platforms stay.'}</p>}
          <p><b className="text-text">{post.canDelete ? 'Only remove here' : 'Remove'}</b> is for a post you already deleted on the platform. It leaves this calendar for everyone, on both sites. If it is still live on the platform, it stays there.</p>
        </div>
        {error && <p role="alert" className="flex items-center gap-2 rounded-ui bg-danger-bg px-3 py-2 text-sm text-danger"><AlertCircle size={15} className="shrink-0" /> {error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" autoFocus onClick={onClose} className="rounded-ui border border-line px-4 py-2 text-sm font-semibold">Cancel</button>
          <button type="button" onClick={() => remove(false)} disabled={Boolean(busy)} className={`flex items-center gap-1.5 rounded-ui px-4 py-2 text-sm font-bold disabled:opacity-40 ${post.canDelete ? 'border border-line' : 'bg-danger text-white'}`}>
            {busy === 'list' && <Loader2 size={15} className="animate-spin" />} {post.canDelete ? 'Only remove here' : 'Remove'}
          </button>
          {post.canDelete && (
            <button type="button" onClick={() => remove(true)} disabled={Boolean(busy)} className="flex items-center gap-1.5 rounded-ui bg-danger px-4 py-2 text-sm font-bold text-white disabled:opacity-40">
              {busy === 'live' && <Loader2 size={15} className="animate-spin" />} Delete from LinkedIn
            </button>
          )}
        </div>
      </div>
    </Modal>,
    document.body,
  )
}
