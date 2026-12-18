import clsx from 'clsx'
import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { navItems } from '../../config/navigation'
import { usePermissionStore } from '../../store/permissionStore'
import Modal from '../ui/Modal'

const roleName = { team: 'GBED Team' }

// "Apply this same access to others": copies one person's exact pages to:
//   1. all GBED Team members
//   2. all new GBED joiners (people who sign up later)
//   3. all GBED Team members except the people ticked
// Options 1 or 3 can be combined with 2.
export default function ApplyAccessDialog({ person, change = {}, onClose }) {
  const { people, canPerson, act } = usePermissionStore()
  const others = people.filter((p) => p.role === person.role && p.status !== 'denied' && p.email !== person.email)
  const pages = navItems.filter((i) => canPerson(person, i.key))
  const first = person.name.split(' ')[0]

  const [to, setTo] = useState('all') // 'all' | 'except' | 'none'
  const [forNew, setForNew] = useState(true)
  const [left, setLeft] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const toggleLeft = (email) => setLeft((l) => (l.includes(email) ? l.filter((e) => e !== email) : [...l, email]))
  const count = to === 'all' ? others.length : to === 'except' ? others.length - left.length : 0
  const ready = (to !== 'except' || (left.length > 0 && left.length < others.length)) && (count > 0 || forNew)

  const apply = async () => {
    setBusy(true)
    setError('')
    const res = await act({ action: 'copy-access', email: person.email, to, forNew, ...(to === 'except' ? { except: left } : {}) })
    setBusy(false)
    if (res.ok) onClose()
    else setError(res.error)
  }

  const choice = (id, title, text) => (
    <button
      type="button"
      role="radio"
      aria-checked={to === id}
      onClick={() => setTo(id)}
      className={clsx('flex w-full items-start gap-3 rounded-xl border p-3 text-left transition', to === id ? 'border-brand bg-brand/5' : 'border-line hover:border-muted')}
    >
      <span className={clsx('mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2', to === id ? 'border-brand' : 'border-line')}>
        {to === id && <span className="h-2 w-2 rounded-full bg-brand" />}
      </span>
      <span>
        <span className="block text-sm font-bold">{title}</span>
        <span className="block text-xs text-muted">{text}</span>
      </span>
    </button>
  )

  return (
    <Modal title={`Apply ${first}’s access to others`} onClose={onClose}>
      <div className="space-y-4 p-6">
        {change.page && (
          <p className="rounded-xl bg-good/10 px-3 py-2 text-sm text-good">
            ✓ {change.on ? 'Allowed' : 'Blocked'} <b>{change.page}</b> for {person.name}. Nobody else was changed.
          </p>
        )}
        <p className="text-sm font-semibold">Should anyone else get the same access as {first}?</p>
        <div className="rounded-xl bg-hover/60 p-3">
          <p className="text-xs font-semibold text-muted">{first} can open {pages.length} of {navItems.length} pages:</p>
          <p className="mt-1 text-sm">{pages.map((p) => p.label).join(', ') || 'no pages'}</p>
          <p className="mt-1 text-xs text-muted">The people you choose get exactly these pages, nothing more and nothing less.</p>
        </div>

        <div role="radiogroup" aria-label="Current members" className="space-y-2">
          {choice('all', `1. All ${roleName[person.role]} members`, `All ${others.length} other members today.`)}
          {others.length > 1 && choice('except', `3. All ${roleName[person.role]} members except…`, 'Everyone today except the people you tick. They keep what they have.')}
          {choice('none', 'No current members', 'Leave everyone who is already on the team as they are.')}
        </div>

        {to === 'except' && (
          <div className="rounded-xl border border-line">
            <p className="border-b border-line px-3 py-2 text-xs font-semibold text-muted">Leave out ({left.length} ticked)</p>
            <ul className="max-h-48 divide-y divide-line overflow-y-auto">
              {others.map((m) => (
                <li key={m.email}>
                  <label className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-hover/50">
                    <input type="checkbox" checked={left.includes(m.email)} onChange={() => toggleLeft(m.email)} className="h-4 w-4 accent-[var(--brand)]" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{m.name}</span>
                      <span className="block truncate text-xs text-muted">{m.email}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        )}

        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3">
          <input type="checkbox" checked={forNew} onChange={(e) => setForNew(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--brand)]" />
          <span>
            <span className="block text-sm font-bold">2. All new {roleName[person.role]} joiners</span>
            <span className="block text-xs text-muted">People approved from now on start with these same pages. This also updates the Roles tab.</span>
          </span>
        </label>

        {error && <p role="alert" className="rounded-ui bg-danger-bg px-3 py-2 text-sm text-danger">{error}</p>}

        <div className="flex items-center justify-end gap-2 pt-1">
          <span className="mr-auto text-xs text-muted">
            {count > 0 ? `${count} ${count === 1 ? 'person' : 'people'}` : 'Nobody now'}{forNew ? ' + new joiners' : ''}
          </span>
          <button type="button" onClick={onClose} className="rounded-ui border border-line px-4 py-2 text-sm font-semibold">{change.page ? `No, only ${first}` : 'Cancel'}</button>
          <button type="button" onClick={apply} disabled={busy || !ready}
            className="flex items-center gap-1.5 rounded-ui bg-brand px-4 py-2 text-sm font-bold text-on-brand hover:bg-brand-hover disabled:opacity-40">
            {busy && <Loader2 size={14} className="animate-spin" />} Apply to them too
          </button>
        </div>
      </div>
    </Modal>
  )
}
