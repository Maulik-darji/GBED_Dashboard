import { Check, Copy, KeyRound, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { usePermissionStore } from '../../store/permissionStore'
import Modal from '../ui/Modal'

const whenText = (iso) => new Date(iso).toLocaleString('en-IN', {
  day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true,
})

// Shown once, right after an admin adds someone or resets their password. The
// server keeps only a hash, so once this box is closed the password is gone:
// "Reset password" makes a new one.
export default function TemporaryPasswordDialog({ person, password, hours, isNew, onClose }) {
  const [copied, setCopied] = useState('')
  // The exact expiry the server saved (the list was refreshed by this change)
  const saved = usePermissionStore((s) => s.people.find((p) => p.email === person.email)?.temporaryExpiresAt)
  const [fallback] = useState(() => new Date(Date.now() + hours * 3600 * 1000).toISOString())
  const expires = whenText(saved || fallback)
  const site = `${window.location.origin}${import.meta.env.BASE_URL}login`
  // Only the login details and the expiry
  const message = [
    'GBED Dashboard login',
    '',
    `Website: ${site}`,
    `Email: ${person.email}`,
    `Temporary password: ${password}`,
    '',
    `Expires: ${expires} (if not used)`,
  ].join('\n')

  const copy = async (what, text) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(what)
      setTimeout(() => setCopied((c) => (c === what ? '' : c)), 2000)
    } catch {
      setCopied('')
    }
  }

  const copyButton = (what, text, label) => (
    <button type="button" onClick={() => copy(what, text)}
      className="flex items-center gap-1.5 rounded-ui border border-line px-3 py-2 text-sm font-semibold hover:border-text">
      {copied === what ? <><Check size={14} className="text-good" /> Copied</> : <><Copy size={14} /> {label}</>}
    </button>
  )

  return (
    <Modal title={isNew ? `${person.name} is added` : `New password for ${person.name}`} onClose={onClose}>
      <div className="space-y-4 p-6">
        <p className="text-sm leading-relaxed">
          Send these details to <b>{person.email}</b> from your own email or Teams. They will choose their own password the first time they sign in.
        </p>

        <div className="rounded-xl border border-line bg-page p-4">
          <p className="font-mono text-xs tracking-wide text-muted">Temporary password</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-3">
            <KeyRound size={18} className="shrink-0 text-brand" />
            <code data-testid="temporary-password" className="flex-1 select-all break-all font-mono text-xl font-bold tracking-wider">{password}</code>
            {copyButton('password', password, 'Copy')}
          </div>
          <p className="mt-2 text-xs text-muted">Expires {expires} if not used. Signing in with it again after they choose their own won’t work.</p>
        </div>

        <details className="rounded-xl border border-line">
          <summary className="cursor-pointer px-4 py-2.5 text-sm font-semibold">Ready-to-send message</summary>
          <pre className="whitespace-pre-wrap border-t border-line px-4 py-3 font-sans text-sm leading-relaxed">{message}</pre>
        </details>

        <p className="flex items-start gap-2 rounded-ui bg-warn/10 px-3 py-2.5 text-xs leading-relaxed text-warn">
          <TriangleAlert size={14} className="mt-0.5 shrink-0" />
          This password is shown only now. After you close this box it can’t be seen again; use “Reset password” to make a new one.
        </p>

        <div className="flex flex-wrap items-center justify-end gap-2">
          {copyButton('message', message, 'Copy message')}
          <button type="button" onClick={onClose} className="rounded-ui bg-brand px-4 py-2 text-sm font-bold text-on-brand hover:bg-brand-hover">Done</button>
        </div>
      </div>
    </Modal>
  )
}
