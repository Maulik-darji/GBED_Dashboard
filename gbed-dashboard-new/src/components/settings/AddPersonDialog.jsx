import { AlertCircle, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { usePermissionStore } from '../../store/permissionStore'
import Modal from '../ui/Modal'
import SelectMenu from '../ui/SelectMenu'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const DEPARTMENTS = [
  { value: 'GBED', label: 'GBED' },
  { value: 'HR', label: 'HR' },
  { value: 'Social Media', label: 'Social Media' },
]
// "team" is the role's name on the server
const ROLES = [
  { value: 'team', label: 'Employee' },
  { value: 'admin', label: 'Admin' },
]

// Settings → Users → "Add person". The server makes a temporary password and
// sends it back once; onAdded shows it to the admin.
export default function AddPersonDialog({ onClose, onAdded }) {
  const act = usePermissionStore((s) => s.act)
  const domains = usePermissionStore((s) => s.domains)
  const [form, setForm] = useState({ name: '', email: '', department: '', role: 'team' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const set = (key) => (e) => setValue(key, e.target.value)
  const setValue = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }))
    setError('')
  }

  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    const email = form.email.trim().toLowerCase()
    if (form.name.trim().length < 2) return setError('Enter their full name.')
    if (!form.department) return setError('Choose their department.')
    if (!EMAIL.test(email)) return setError('Enter a valid email address.')
    if (domains.length && !domains.includes(email.split('@')[1])) return setError(`Use their company email (${domains.map((d) => `@${d}`).join(' or ')}).`)
    setBusy(true)
    const res = await act({ action: 'add', name: form.name.trim(), email, department: form.department.trim(), role: form.role })
    setBusy(false)
    if (!res.ok) return setError(res.error)
    onAdded({ name: form.name.trim(), email }, res.temporaryPassword)
  }

  const input = 'w-full rounded-ui border border-line bg-page px-3 py-2.5 text-sm outline-none focus:border-brand'
  const label = 'mb-1.5 block font-mono text-xs tracking-wide text-muted'

  return (
    <Modal title="Add a person" onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4 p-6">
        <p className="text-sm leading-relaxed text-muted">
          They get a temporary password that you send them yourself. When they first sign in, they choose their own.
        </p>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className={label}>Full name</span>
            <input autoFocus autoComplete="off" maxLength={80} value={form.name} onChange={set('name')} className={input} />
          </label>
          <div>
            <span className={label}>Department</span>
            <SelectMenu className="w-full" ariaLabel="Department" value={form.department} options={DEPARTMENTS} placeholder="Choose department" onChange={(v) => setValue('department', v)} />
          </div>
          <label className="block sm:col-span-2">
            <span className={label}>Company email</span>
            <input type="email" autoComplete="off" maxLength={254} spellCheck={false}
              placeholder={`name@${domains[0] || 'patelinfra.com'}`} value={form.email} onChange={set('email')} className={input} />
          </label>
          <div className="sm:col-span-2">
            <span className={label}>Role</span>
            <SelectMenu className="w-full" ariaLabel="Role" value={form.role} options={ROLES} onChange={(v) => setValue('role', v)} />
          </div>
        </div>

        {error && (
          <p role="alert" className="flex items-center gap-2 rounded-ui bg-danger-bg px-3 py-2 text-sm text-danger">
            <AlertCircle size={15} className="shrink-0" /> {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="rounded-ui border border-line px-4 py-2 text-sm font-semibold">Cancel</button>
          <button type="submit" disabled={busy}
            className="flex items-center gap-1.5 rounded-ui bg-brand px-4 py-2 text-sm font-bold text-on-brand hover:bg-brand-hover disabled:opacity-40">
            {busy && <Loader2 size={14} className="animate-spin" />} Add and make password
          </button>
        </div>
      </form>
    </Modal>
  )
}
