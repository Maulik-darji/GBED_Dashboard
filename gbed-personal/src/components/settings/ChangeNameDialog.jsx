import { AlertCircle, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useAuthStore } from '../../store/authStore'
import { usePermissionStore } from '../../store/permissionStore'
import Modal from '../ui/Modal'

// The signed-in person changes their own name. Opened from the account menu
// and from their own row in Settings → Users.
export default function ChangeNameDialog({ onClose }) {
  const { user, changeName } = useAuthStore()
  const [name, setName] = useState(user.name)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const next = name.trim().replace(/\s+/g, ' ')

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    const res = await changeName(next)
    setBusy(false)
    if (!res.ok) return setError(res.error)
    // The list in Settings → Users, when it is open
    if (usePermissionStore.getState().status === 'ready') usePermissionStore.getState().load()
    onClose()
  }

  // Outside the sidebar, which would otherwise clip it
  return createPortal(
    <Modal title="Change your name" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4 p-6">
        <label className="block">
          <span className="mb-1.5 block font-mono text-xs tracking-wide text-muted">Full name</span>
          <input autoFocus autoComplete="name" value={name} maxLength={80} onChange={(e) => { setName(e.target.value); setError('') }} onFocus={(e) => e.target.select()}
            className="w-full rounded-ui border border-line bg-page px-3 py-2.5 text-sm outline-none focus:border-brand" />
        </label>
        <p className="text-xs text-muted">Everyone sees this name. You still sign in with {user.email}.</p>
        {error && <p role="alert" className="flex items-center gap-2 rounded-ui bg-danger-bg px-3 py-2 text-sm text-danger"><AlertCircle size={15} className="shrink-0" /> {error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-ui border border-line px-4 py-2 text-sm font-semibold">Cancel</button>
          <button type="submit" disabled={busy || next.length < 2 || next === user.name}
            className="flex items-center gap-1.5 rounded-ui bg-brand px-4 py-2 text-sm font-bold text-on-brand hover:bg-brand-hover disabled:opacity-40">
            {busy && <Loader2 size={15} className="animate-spin" />} Save
          </button>
        </div>
      </form>
    </Modal>,
    document.body,
  )
}
