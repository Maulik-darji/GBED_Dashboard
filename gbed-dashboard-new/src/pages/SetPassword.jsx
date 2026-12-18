import clsx from 'clsx'
import { AlertCircle, Check, Clock, KeyRound, Loader2, LogOut } from 'lucide-react'
import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import PasswordInput from '../components/auth/PasswordInput'
import PasswordStrength from '../components/auth/PasswordStrength'
import useCountdown, { clock } from '../hooks/useCountdown'
import { useAuthStore } from '../store/authStore'
import { passwordProblem } from '../utils/passwordRules'
import logo from '../assets/patel-logo-light.png'

// "Choose your password". Everyone who signs in with a temporary password from
// IT lands here and can't open any other page until they finish (the server
// refuses everything else too, see api/_lib/session.js).
export default function SetPassword() {
  const user = useAuthStore((s) => s.user)
  const changePassword = useAuthStore((s) => s.changePassword)
  const logout = useAuthStore((s) => s.logout)
  const navigate = useNavigate()
  const [current, setCurrent] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [shake, setShake] = useState(0)
  const wait = useCountdown()

  if (!user) return <Navigate to="/login" replace />
  const temporary = Boolean(user.mustChangePassword)
  const who = { email: user.email, name: user.name }
  const repeated = confirm.length > 0
  const matches = repeated && confirm === password

  const fail = (message) => {
    setError(message)
    setShake((n) => n + 1)
  }

  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    if (!current) return fail(temporary ? 'Enter the temporary password IT sent you.' : 'Enter your current password.')
    const problem = passwordProblem(password, who)
    if (problem) return fail(problem)
    if (password !== confirm) return fail('The two new passwords are not the same.')
    if (password === current) return fail('Choose a password that is different from the one you have now.')
    setBusy(true)
    const res = await changePassword(current, password)
    setBusy(false)
    if (!res.ok) {
      if (res.status === 429 && res.retryAfter) {
        setError('')
        wait.start(res.retryAfter)
        return setShake((n) => n + 1)
      }
      if (res.status === 401) setCurrent('')
      return fail(res.error)
    }
    navigate('/master', { replace: true })
  }

  const input = 'w-full rounded-ui border border-line bg-card px-4 py-3 text-text outline-none transition focus:border-text focus:ring-1 focus:ring-text'
  const label = 'mb-1.5 block font-mono text-xs tracking-wide text-muted'

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-page px-5 py-10">
      <div className="anim-fade mb-8 rounded-xl bg-[#141210] px-5 py-3">
        <img src={logo} alt="Patel" className="h-7 w-auto" />
      </div>

      <div key={shake} className={clsx('anim-dialog w-full max-w-md rounded-3xl border border-line bg-card p-9 shadow-[0_20px_60px_-25px_rgba(22,19,15,0.25)]', shake && 'anim-shake')}>
        <span className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-brand/15 text-brand"><KeyRound size={20} /></span>
        <h1 className="text-3xl font-extrabold tracking-tight">Choose your password</h1>
        <p className="mt-2 leading-relaxed text-muted">
          {temporary
            ? <>Welcome, {user.name.split(' ')[0]}. You signed in with a temporary password from IT. Choose your own now: you’ll use it from next time.</>
            : <>Change the password for <span className="break-all font-semibold text-text">{user.email}</span>.</>}
        </p>

        {wait.left > 0 && (
          <div role="alert" className="anim-pop mt-5 flex items-center gap-2 rounded-ui bg-danger-bg px-3 py-2.5 text-sm text-danger">
            <Clock size={16} className="shrink-0" />
            <span>
              Too many attempts. Try again in{' '}
              <span className="font-bold tabular-nums" aria-hidden="true">{clock(wait.left)}</span>
              <span className="sr-only">{Math.ceil(wait.left / 60)} minutes</span>.
            </span>
          </div>
        )}
        {error && (
          <div role="alert" className="anim-pop mt-5 flex items-center gap-2 rounded-ui bg-danger-bg px-3 py-2.5 text-sm text-danger">
            <AlertCircle size={16} className="shrink-0" /> {error}
          </div>
        )}

        <form onSubmit={submit} noValidate className="mt-6 space-y-4">
          {/* hidden username field so password managers save the new password with the right email */}
          <input type="email" name="username" autoComplete="username" value={user.email} readOnly hidden />
          <label className="block">
            <span className={label}>{temporary ? 'Temporary password' : 'Current password'}</span>
            <PasswordInput autoComplete="current-password" autoFocus maxLength={128} disabled={busy} value={current}
              onChange={(e) => { setCurrent(e.target.value); setError('') }} className={input} />
          </label>
          <label className="block">
            <span className={label}>New password</span>
            <PasswordInput autoComplete="new-password" maxLength={128} disabled={busy} value={password}
              onChange={(e) => { setPassword(e.target.value); setError('') }} aria-describedby="new-password-rules" className={input} />
          </label>
          <PasswordStrength id="new-password-rules" password={password} who={who} />
          <label className="block">
            <span className={label}>Repeat new password</span>
            <PasswordInput autoComplete="new-password" maxLength={128} disabled={busy} value={confirm}
              onChange={(e) => { setConfirm(e.target.value); setError('') }} className={input} />
            {repeated && (
              <span role="status" className={clsx('mt-1 flex items-center gap-1 text-xs font-semibold', matches ? 'text-good' : 'text-danger')}>
                {matches ? <><Check size={13} /> Passwords match</> : 'Passwords do not match yet'}
              </span>
            )}
          </label>
          <button type="submit" disabled={busy || !current || !password || !confirm || wait.left > 0}
            className="flex w-full items-center justify-center gap-2 rounded-ui bg-brand py-3 text-sm font-bold text-on-brand shadow-[0_8px_20px_-10px_rgba(245,130,32,0.8)] transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none">
            {busy ? <><Loader2 size={16} className="animate-spin" /> Saving…</> : wait.left > 0 ? `Try again in ${clock(wait.left)}` : 'Save password and continue'}
          </button>
        </form>

        <button type="button" onClick={async () => { const r = await logout(); if (!r.ok) window.alert(r.error) }} disabled={busy}
          className="mx-auto mt-5 flex items-center justify-center gap-1.5 text-sm text-muted hover:text-text">
          <LogOut size={14} /> Sign out
        </button>
      </div>
    </div>
  )
}
