import clsx from 'clsx'
import { AlertCircle, Check, ChevronDown, KeyRound, Lock, PencilLine, RotateCcw, Trash2, UserPlus, Users, X } from 'lucide-react'
import { useState } from 'react'
import { navItems } from '../../config/navigation'
import { useAuthStore } from '../../store/authStore'
import { usePermissionStore } from '../../store/permissionStore'
import AddPersonDialog from './AddPersonDialog'
import ApplyAccessDialog from './ApplyAccessDialog'
import ChangeNameDialog from './ChangeNameDialog'
import SelectMenu from '../ui/SelectMenu'
import TemporaryPasswordDialog from './TemporaryPasswordDialog'

const roleName = { admin: 'Admin', team: 'Employee' }
const ROLE_OPTIONS = [{ value: 'team', label: 'Employee' }, { value: 'admin', label: 'Admin' }]

const statusStyle = {
  active: ['Active', 'bg-good/12 text-good'],
  pending: ['Waiting', 'bg-warn/15 text-warn'],
  denied: ['Blocked', 'bg-danger-bg text-danger'],
}
const when = (iso) => (iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '')

function Avatar({ name }) {
  return <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-hover text-xs font-bold">{name?.[0]?.toUpperCase() || '?'}</span>
}

// Microsoft sign-ins waiting for the admin
function Requests({ list }) {
  const act = usePermissionStore((s) => s.act)
  const [roles, setRoles] = useState({})
  const [busy, setBusy] = useState('')
  const run = async (email, body) => {
    setBusy(email)
    await act({ email, ...body })
    setBusy('')
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-brand/40 bg-card">
      <div className="flex items-center gap-2 border-b border-line px-5 py-4">
        <UserPlus size={16} className="text-brand" />
        <p className="font-bold">Access requests</p>
        <span className="rounded-full bg-brand px-1.5 text-[11px] font-bold text-on-brand">{list.length}</span>
        <p className="ml-auto hidden text-xs text-muted sm:block">They can’t sign in until you approve them.</p>
      </div>
      <ul className="divide-y divide-line">
        {list.map((p) => (
          <li key={p.email} className="flex flex-wrap items-center gap-3 px-5 py-3">
            <Avatar name={p.name} />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold">{p.name}</span>
              <span className="block truncate text-xs text-muted">
                {p.email}{p.department ? ` · ${p.department}` : ''} · asked {when(p.requestedAt)}{p.via === 'microsoft' ? ' · Microsoft' : ''}
              </span>
            </span>
            <SelectMenu
              value={roles[p.email] || 'team'}
              options={ROLE_OPTIONS}
              onChange={(v) => setRoles((r) => ({ ...r, [p.email]: v }))}
              ariaLabel={`Role for ${p.name}`}
              className="w-32"
            />
            <button type="button" disabled={busy === p.email} onClick={() => run(p.email, { action: 'approve', role: roles[p.email] || 'team' })}
              className="flex items-center gap-1.5 rounded-ui bg-good px-3 py-2 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50">
              <Check size={15} /> Approve
            </button>
            <button type="button" disabled={busy === p.email} onClick={() => run(p.email, { action: 'deny' })}
              className="flex items-center gap-1.5 rounded-ui border border-danger/50 px-3 py-2 text-sm font-bold text-danger hover:bg-danger/10 disabled:opacity-50">
              <X size={15} /> Deny
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

// Per-person page access: Allow or Block each page. Matching the role rule
// stores nothing, so only real differences count as exceptions.
function PageAccess({ person }) {
  const { rule, can, canPerson, setPersonRule } = usePermissionStore()
  usePermissionStore((s) => s.access)
  const [busy, setBusy] = useState('')
  const [applying, setApplying] = useState(null) // set when the button opens the box
  // One at a time, so the list on screen always ends up with the last answer
  const reset = async () => {
    setBusy('reset')
    for (const { key } of navItems) if (rule(person.email, key) !== undefined) await setPersonRule(person.email, key, null)
    setBusy('')
  }

  if (person.role === 'admin') {
    return <p className="px-5 pb-4 text-xs text-muted">Admins can open every page. Change their role to limit what they see.</p>
  }


  return (
    <div className="px-5 pb-4">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <p className="flex-1 text-xs text-muted">
          A change here is saved for {person.name.split(' ')[0]} only. To give other {roleName[person.role]} members the same access, use the button.
        </p>
        <button type="button" onClick={() => setApplying({})}
          className="flex items-center gap-1.5 rounded-ui border border-brand px-3 py-1.5 text-xs font-bold text-brand hover:bg-brand/10">
          <Users size={13} /> Apply this access to others…
        </button>
      </div>
      <ul className="divide-y divide-line rounded-xl border border-line">
        {navItems.map(({ key, label, icon: Icon, adminOnly }) => {
          const own = rule(person.email, key)
          const opens = canPerson(person, key)
          const choice = opens ? 'allow' : 'block'
          // Changes only this person. Same as the role rule → no exception stored.
          const pick = async (value) => {
            setBusy(key)
            await setPersonRule(person.email, key, value === can(person.role, key) ? null : value)
            setBusy('')
          }
          return (
            <li key={key} className="flex items-center gap-3 px-3 py-2">
              <Icon size={15} className="shrink-0 text-muted" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{label}</span>
                <span className={clsx('text-[11px]', opens ? 'text-good' : 'text-muted')}>
                  {adminOnly ? <span className="inline-flex items-center gap-1"><Lock size={10} /> Admin only</span>
                    : `${opens ? 'Can open' : 'Hidden'}${own === undefined ? ' · same as role' : ' · exception for this person'}`}
                </span>
              </span>
              {!adminOnly && (
                <div role="radiogroup" aria-label={`${label} for ${person.name}`} className="flex rounded-ui border border-line p-0.5 text-xs font-bold">
                  {[['allow', 'Allow', true], ['block', 'Block', false]].map(([id, text, value]) => (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={choice === id}
                      disabled={busy === key}
                      onClick={() => choice !== id && pick(value)}
                      className={clsx('rounded-[6px] px-2.5 py-1 transition',
                        choice === id ? (id === 'block' ? 'bg-danger text-white' : 'bg-good text-white') : 'text-muted hover:text-text')}
                    >
                      {text}
                    </button>
                  ))}
                </div>
              )}
            </li>
          )
        })}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        {Object.keys(usePermissionStore.getState().access.users[person.email] || {}).length > 0 && (
          <button type="button" disabled={busy === 'reset'} onClick={reset}
            className="flex items-center gap-1 text-xs font-semibold text-muted hover:text-text hover:underline disabled:opacity-50">
            <RotateCcw size={12} /> Reset to the role rule
          </button>
        )}
      </div>
      {applying && <ApplyAccessDialog person={person} change={applying} onClose={() => setApplying(null)} />}
    </div>
  )
}

function Person({ person, me, onPassword }) {
  const { act, canPerson } = usePermissionStore()
  const access = usePermissionStore((s) => s.access)
  const [open, setOpen] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [resetting, setResetting] = useState('') // '' | 'ask' | 'busy'
  const canReset = !person.builtIn && person.email !== me && person.via !== 'microsoft'
  const reset = async () => {
    setResetting('busy')
    const res = await act({ action: 'reset-password', email: person.email })
    setResetting('')
    if (res.ok && res.temporaryPassword) onPassword(person, res.temporaryPassword, false)
  }
  const [label, style] = statusStyle[person.status]
  const pages = navItems.filter((i) => canPerson(person, i.key)).length
  const exceptions = Object.keys(access.users[person.email] || {}).length
  const locked = person.builtIn || person.email === me

  return (
    <li>
      <div className="flex flex-wrap items-center gap-3 px-5 py-3">
        <Avatar name={person.name} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 text-sm font-bold">
            {person.name}
            {person.email === me && <span className="text-xs font-normal text-muted">(you)</span>}
            {person.email === me && (
              <button type="button" onClick={() => setRenaming(true)} title="Change your name" aria-label="Change your name" className="rounded-md p-1 text-muted hover:bg-hover hover:text-text">
                <PencilLine size={13} />
              </button>
            )}
            <span className={clsx('rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase', style)}>{label}</span>
            {person.temporary && person.status === 'active' && (
              <span title={person.temporaryExpired ? 'Their temporary password has expired. Reset it to send a new one.' : `Hasn’t signed in and chosen a password yet${person.temporaryExpiresAt ? ` · works until ${when(person.temporaryExpiresAt)}` : ''}`}
                className={clsx('rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase', person.temporaryExpired ? 'bg-danger-bg text-danger' : 'bg-brand/15 text-brand')}>
                {person.temporaryExpired ? 'Password expired' : 'Temporary password'}
              </span>
            )}
          </span>
          <span className="block truncate text-xs text-muted">{person.email}{person.department ? ` · ${person.department}` : ''}{person.builtIn ? ' · built-in' : ''}</span>
        </span>

        {locked ? (
          <span className="rounded-md bg-hover px-2 py-1 text-xs">{roleName[person.role]}</span>
        ) : (
          <SelectMenu
            size="sm"
            value={person.role}
            options={ROLE_OPTIONS}
            onChange={(v) => v !== person.role && act({ action: 'role', email: person.email, role: v })}
            ariaLabel={`Role for ${person.name}`}
            className="w-28"
          />
        )}

        {person.status === 'active' && (
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}
            className="flex items-center gap-1 rounded-ui border border-line px-2.5 py-1.5 text-xs font-semibold hover:border-text">
            {person.role === 'admin' ? 'All pages' : `${pages} of ${navItems.length} pages`}
            {exceptions > 0 && <span className="rounded bg-brand/15 px-1 text-[10px] text-brand">{exceptions} own</span>}
            <ChevronDown size={13} className={clsx('transition', open && 'rotate-180')} />
          </button>
        )}
        {canReset && (resetting === 'ask' ? (
          <span className="flex items-center gap-1 text-xs">
            <button type="button" onClick={reset} className="rounded-ui bg-brand px-2 py-1.5 font-bold text-on-brand">Make new password</button>
            <button type="button" onClick={() => setResetting('')} className="px-1.5 py-1.5 text-muted">Cancel</button>
          </span>
        ) : (
          <button type="button" disabled={resetting === 'busy'} onClick={() => setResetting('ask')}
            title="Make a new temporary password (they forgot theirs). Signs them out everywhere."
            className="flex items-center gap-1 rounded-ui border border-line px-2.5 py-1.5 text-xs font-semibold hover:border-text disabled:opacity-50">
            <KeyRound size={13} /> Reset password
          </button>
        ))}
        {person.status === 'denied' && !locked && (
          <button type="button" onClick={() => act({ action: 'approve', email: person.email })} className="rounded-ui border border-line px-2.5 py-1.5 text-xs font-semibold hover:border-text">Let in</button>
        )}
        {person.status === 'active' && !locked && (
          <button type="button" onClick={() => act({ action: 'deny', email: person.email })} className="rounded-ui border border-line px-2.5 py-1.5 text-xs font-semibold text-muted hover:border-danger hover:text-danger">Block</button>
        )}
        {person.builtIn && (
          <span title="Built-in: set in the server settings so the dashboard always has an admin. It can’t be changed or removed here."
            className="rounded-lg p-1.5 text-muted"><Lock size={15} aria-label="Built-in, can’t be removed here" /></span>
        )}
        {!locked && (confirm ? (
          <span className="flex items-center gap-1 text-xs">
            <button type="button" onClick={() => act({ action: 'remove', email: person.email })} className="rounded-ui bg-danger px-2 py-1.5 font-bold text-white">Delete</button>
            <button type="button" onClick={() => setConfirm(false)} className="px-1.5 py-1.5 text-muted">Cancel</button>
          </span>
        ) : (
          <button type="button" onClick={() => setConfirm(true)} aria-label={`Delete ${person.name}`} className="rounded-lg p-1.5 text-muted hover:bg-danger-bg hover:text-danger"><Trash2 size={15} /></button>
        ))}
      </div>
      {open && person.status === 'active' && <PageAccess person={person} />}
      {renaming && <ChangeNameDialog onClose={() => setRenaming(false)} />}
    </li>
  )
}

// Settings → Users
export default function PeoplePanel() {
  const { people, status, error, storeReady, temporaryHours } = usePermissionStore()
  const me = useAuthStore((s) => s.user?.email)
  const [adding, setAdding] = useState(false)
  const [shown, setShown] = useState(null) // { person, password, isNew }: the temporary password, shown once
  const requests = people.filter((p) => p.status === 'pending')
  const others = people.filter((p) => p.status !== 'pending')

  if (status === 'loading' || status === 'idle') return <p className="p-6 text-sm text-muted">Loading people…</p>
  if (status === 'error') return <p role="alert" className="flex items-center gap-2 rounded-2xl bg-danger-bg p-4 text-sm text-danger"><AlertCircle size={16} /> {error}</p>

  return (
    <div className="space-y-4">
      {!storeReady && (
        <p className="rounded-2xl border border-warn/40 bg-warn/10 p-4 text-sm">The database is not connected, so people can’t be added yet. Only the built-in people can sign in.</p>
      )}
      {error && <p role="alert" className="flex items-center gap-2 rounded-ui bg-danger-bg px-3 py-2 text-sm text-danger"><AlertCircle size={15} /> {error}</p>}
      {requests.length > 0 && <Requests list={requests} />}

      <section className="overflow-hidden rounded-2xl border border-line bg-card">
        <div className="flex flex-wrap items-start gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0 flex-1">
            <p className="font-bold">People</p>
            <p className="mt-0.5 text-xs text-muted">
              Add someone to give them a temporary password; they choose their own when they first sign in.
              Forgot it? Use “Reset password”. Open someone’s pages to give them more or less than their role.
            </p>
          </div>
          <button type="button" onClick={() => setAdding(true)} disabled={!storeReady}
            className="flex items-center gap-1.5 rounded-ui bg-brand px-3.5 py-2 text-sm font-bold text-on-brand hover:bg-brand-hover disabled:opacity-40">
            <UserPlus size={15} /> Add person
          </button>
        </div>
        <ul className="divide-y divide-line">
          {others.map((p) => <Person key={p.email} person={p} me={me} onPassword={(person, password, isNew) => setShown({ person, password, isNew })} />)}
        </ul>
      </section>

      {adding && (
        <AddPersonDialog
          onClose={() => setAdding(false)}
          onAdded={(person, password) => { setAdding(false); setShown({ person, password, isNew: true }) }}
        />
      )}
      {shown && <TemporaryPasswordDialog {...shown} hours={temporaryHours} onClose={() => setShown(null)} />}
    </div>
  )
}
