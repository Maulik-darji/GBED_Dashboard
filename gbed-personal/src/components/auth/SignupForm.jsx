import clsx from 'clsx'
import { AlertCircle, ArrowLeft, Check, Loader2, UserPlus } from 'lucide-react'
import { useState } from 'react'
import usePageState from '../../hooks/usePageState'
import { useAuthStore } from '../../store/authStore'
import { passwordProblem } from '../../utils/passwordRules'
import PasswordInput from './PasswordInput'
import PasswordStrength from './PasswordStrength'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

// "Create an account": makes the Supabase account (Supabase emails a link to
// confirm it) and sends an access request to the admin, who approves it in
// Settings → Users. People listed in GBED_USERS are let in straight away.
export default function SignupForm({ input, primary, onDone, onCancel, onError }) {
  const signup = useAuthStore((s) => s.signup)
  // Name, email and department survive a refresh; the passwords are never saved
  const [saved, setSaved] = usePageState('signup.form', { name: '', email: '', department: '' }, (v) => v && typeof v === 'object')
  const [codes, setCodes] = useState({ code: '', confirm: '' })
  const form = { name: String(saved.name || ''), email: String(saved.email || ''), department: String(saved.department || ''), ...codes }
  const setForm = (change) => {
    const next = change(form)
    setCodes({ code: next.code, confirm: next.confirm })
    setSaved({ name: next.name, email: next.email, department: next.department })
  }
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (key) => (e) => {
    const value = key === 'code' || key === 'confirm' ? e.target.value.slice(0, 128) : e.target.value
    setForm((f) => ({ ...f, [key]: value }))
    setError('')
  }

  const fail = (message) => {
    setError(message)
    onError()
  }

  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    if (form.name.trim().length < 2) return fail('Enter your full name.')
    if (!EMAIL.test(form.email.trim())) return fail('Enter a valid email address.')
    const problem = passwordProblem(form.code, { email: form.email.trim(), name: form.name.trim() })
    if (problem) return fail(problem)
    if (form.code !== form.confirm) return fail('The two passwords are not the same.')
    setBusy(true)
    const res = await signup({ name: form.name.trim(), email: form.email.trim(), department: form.department.trim(), password: form.code })
    setBusy(false)
    if (!res.ok) return fail(res.error)
    setSaved({ name: '', email: '', department: '' })
    onDone(res.confirm)
  }

  const label = 'mb-1.5 block font-mono text-xs tracking-wide text-muted'
  const who = { email: form.email.trim(), name: form.name.trim() }
  const repeated = form.confirm.length > 0
  const matches = repeated && form.confirm === form.code

  return (
    <div className="anim-step">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand/15 text-brand"><UserPlus size={18} /></span>
        <h1 className="text-2xl font-extrabold tracking-tight">Create an account</h1>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-muted">Sign up with your email and a password. Confirm the email Supabase sends you; if you are not the owner of this copy, the admin also has to approve you.</p>

      {error && (
        <div role="alert" className="anim-pop mt-4 flex items-center gap-2 rounded-ui bg-danger-bg px-3 py-2.5 text-sm text-danger">
          <AlertCircle size={16} className="shrink-0" /> {error}
        </div>
      )}

      <form onSubmit={submit} noValidate className="mt-5 grid gap-x-4 gap-y-3 sm:grid-cols-2">
        <label className="block">
          <span className={label}>Full name</span>
          <input autoFocus autoComplete="name" maxLength={80} value={form.name} onChange={set('name')} className={input} />
        </label>
        <label className="block">
          <span className={label}>Department <span className="normal-case">(optional)</span></span>
          <input autoComplete="organization-title" maxLength={80} placeholder="e.g. Social media" value={form.department} onChange={set('department')} className={input} />
        </label>
        <label className="block sm:col-span-2">
          <span className={label}>Email</span>
          <input type="email" autoComplete="username" maxLength={254} spellCheck={false} value={form.email} onChange={set('email')} className={input} />
        </label>
        <label className="block">
          <span className={label}>Password</span>
          <PasswordInput autoComplete="new-password" maxLength={128} value={form.code} onChange={set('code')} aria-describedby="signup-password-rules" className={input} />
        </label>
        <label className="block">
          <span className={label}>Repeat password</span>
          <PasswordInput autoComplete="new-password" maxLength={128} value={form.confirm} onChange={set('confirm')} className={input} />
          {repeated && (
            <span role="status" className={clsx('mt-1 flex items-center gap-1 text-xs font-semibold', matches ? 'text-good' : 'text-danger')}>
              {matches ? <><Check size={13} /> Passwords match</> : 'Passwords do not match yet'}
            </span>
          )}
        </label>
        <div className="sm:col-span-2">
          <PasswordStrength id="signup-password-rules" password={form.code} who={who} />
        </div>

        <div className="mt-1 flex flex-col-reverse items-center gap-3 sm:col-span-2 sm:flex-row">
          <button type="button" onClick={onCancel} disabled={busy} className="flex shrink-0 items-center justify-center gap-1.5 px-2 text-sm text-muted hover:text-text">
            <ArrowLeft size={15} /> I already have an account
          </button>
          <button type="submit" disabled={busy} className={`${primary} sm:flex-1`}>
            {busy ? <><Loader2 size={16} className="animate-spin" /> Sending…</> : 'Create account'}
          </button>
        </div>
      </form>
    </div>
  )
}
