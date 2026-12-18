import { useState } from 'react'
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertCircle, ArrowLeft, BarChart3, CalendarClock, Clock, FileSearch, KeyRound,
  Loader2, Mail, ShieldCheck,
} from 'lucide-react'
import PasswordInput from '../components/auth/PasswordInput'
import useCountdown, { clock } from '../hooks/useCountdown'
import usePageState from '../hooks/usePageState'
import SplashScreen from '../components/ui/SplashScreen'
import { useAuthStore } from '../store/authStore'
import logo from '../assets/patel-logo-light.png'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

// Messages for problems reported back by Microsoft sign-in (?error=…)
const ssoErrors = {
  'microsoft-off': 'Microsoft sign-in is not switched on yet. Use your email and password.',
  'microsoft-failed': 'Microsoft sign-in did not finish. Please try again.',
  'not-allowed': 'That Microsoft account is not part of the GBED team. Ask the admin for access.',
  pending: 'Your access request is with the admin. You can sign in once they approve it.',
  expired: 'This temporary password has expired. Ask IT for a new one.',
}

// Only go back to a page inside this site after signing in
const safeFrom = (path) => (typeof path === 'string' && path.startsWith('/') && !path.startsWith('//') && path !== '/set-password' ? path : '/master')

function MicrosoftLogo() {
  return (
    <svg viewBox="0 0 21 21" width="16" height="16" aria-hidden="true">
      <rect x="1" y="1" width="9" height="9" fill="#f25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
      <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
      <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
    </svg>
  )
}

const highlights = [
  { icon: ShieldCheck, title: 'Run audits automatically', text: 'Checks run on schedule, nothing missed.' },
  { icon: FileSearch, title: 'Review every finding', text: 'Issues flagged, each with an owner.' },
  { icon: CalendarClock, title: 'Schedule social posts', text: 'Plan and publish across every channel.' },
  { icon: BarChart3, title: 'Track the results', text: 'Engagement and audit status in one view.' },
]

function BrandPanel() {
  return (
    <aside className="relative hidden w-[40%] shrink-0 flex-col overflow-hidden bg-[#141210] p-10 text-[#f5f0e5] lg:flex">
      {/* warm glow, bottom right */}
      <div className="login-glow pointer-events-none absolute -bottom-40 right-[-10%] h-[440px] w-[440px] rounded-full bg-[radial-gradient(circle,rgba(245,130,32,0.22),transparent_65%)]" />

      <img src={logo} alt="Patel" className="relative h-7 w-auto self-start" />

      <div className="anim-stagger relative my-auto">
        <h2 className="text-[2rem] font-extrabold leading-[1.15] tracking-tight">
          Audits and social media,
          <br />
          automated end to end.
        </h2>

        <ol className="anim-stagger mt-8">
          {highlights.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="relative flex gap-3.5 pb-5 last:pb-0">
              {i < highlights.length - 1 && (
                <span className="absolute left-[17.5px] top-9 h-[calc(100%-36px)] w-px bg-brand/70" />
              )}
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-brand">
                <Icon size={16} />
              </span>
              <div>
                <p className="text-sm font-semibold">{title}</p>
                <p className="text-xs text-[#f5f0e5]/60">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <p className="relative text-xs text-[#f5f0e5]/50">
        GBED Dashboard · audit automation and social media management in one place.
      </p>
    </aside>
  )
}

export default function Login() {
  const user = useAuthStore((s) => s.user)
  const status = useAuthStore((s) => s.status)
  const providers = useAuthStore((s) => s.providers)
  const login = useAuthStore((s) => s.login)
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const from = safeFrom(location.state?.from?.pathname) // land on Master Home after sign-in

  const [waiting, setWaiting] = useState(params.get('error') === 'pending') // not approved yet, blocked, or expired
  // Refreshing keeps the email and step; the password is never saved
  const [step, setStep] = usePageState('login.step', 1, (v) => v === 1 || v === 2)
  const [email, setEmail] = usePageState('login.email', '', (v) => typeof v === 'string')
  const [code, setCode] = useState('')
  const [error, setError] = useState(() => (params.get('error') === 'pending' ? '' : ssoErrors[params.get('error')] || ''))
  const [busy, setBusy] = useState(false)
  const [shake, setShake] = useState(0)
  const wait = useCountdown() // "too many attempts": live time until they may try again

  if (status === 'loading') return <SplashScreen />
  if (user) return <Navigate to={from} replace />

  const fail = (message) => {
    setError(message)
    setShake((n) => n + 1)
  }

  // Step 1 only checks the email looks right. Whether the account exists is
  // never revealed: the server answers the same for a wrong email or code.
  const submitEmail = (e) => {
    e.preventDefault()
    if (!EMAIL.test(email.trim())) return fail('Enter a valid email address.')
    setError('')
    setStep(2)
  }

  const submitCode = async (e) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    const res = await login(email, code)
    setBusy(false)
    if (!res.ok) {
      setCode('')
      if (res.status === 429 && res.retryAfter) {
        setError('')
        wait.start(res.retryAfter)
        return setShake((n) => n + 1)
      }
      if (res.status === 403) { setError(''); return setWaiting(res.error) } // right password, but can't come in (yet)
      return fail(res.error)
    }
    setStep(1)
    navigate(from, { replace: true })
  }

  const back = () => {
    wait.start(0)
    setStep(1)
    setCode('')
    setError('')
  }

  const toSignIn = () => {
    setWaiting(false)
    back()
  }

  const input =
    'w-full rounded-ui border border-line bg-card px-4 py-3 text-text outline-none transition focus:border-text focus:ring-1 focus:ring-text'
  const primary =
    'flex w-full items-center justify-center gap-2 rounded-ui bg-brand py-3 text-sm font-bold text-on-brand shadow-[0_8px_20px_-10px_rgba(245,130,32,0.8)] transition hover:-translate-y-px hover:bg-brand-hover hover:shadow-[0_12px_24px_-10px_rgba(245,130,32,0.9)] disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none'

  return (
    <div className="flex min-h-screen bg-page">
      <BrandPanel />

      <main className="flex flex-1 flex-col items-center justify-center px-5 py-10">
        {/* logo for small screens, where the brand panel is hidden */}
        <div className="anim-fade mb-8 rounded-xl bg-[#141210] px-5 py-3 lg:hidden">
          <img src={logo} alt="Patel" className="h-7 w-auto" />
        </div>

        <div
          key={shake}
          className={`anim-dialog w-full rounded-3xl border border-line bg-card shadow-[0_20px_60px_-25px_rgba(22,19,15,0.25)] transition-[max-width] duration-300 max-w-md p-9 ${shake ? 'anim-shake' : ''}`}
        >
          {waiting ? (
            <div className="anim-step">
              <span className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-warn/15 text-warn"><Clock size={20} /></span>
              <h1 className="text-3xl font-extrabold tracking-tight">Can’t sign in yet</h1>
              <p className="mt-2 leading-relaxed text-muted">{typeof waiting === 'string' ? waiting : ssoErrors.pending}</p>
              <button type="button" onClick={toSignIn} className={`${primary} mt-6`}>Back to sign in</button>
            </div>
          ) : (
          <>
          <div className="mb-7 flex items-center gap-2">
              <span className="h-1.5 w-9 rounded-full bg-brand" />
              <span className="relative h-1.5 w-9 overflow-hidden rounded-full bg-line">
                <span className={`absolute inset-0 origin-left rounded-full bg-brand transition-transform duration-500 ease-out ${step === 2 ? 'scale-x-100' : 'scale-x-0'}`} />
              </span>
              <span className="ml-2 text-sm text-muted">Step {step} of 2</span>
            </div>
  
            <div key={step} className="anim-step">
              <span className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-brand/15 text-brand">
                {step === 1 ? <Mail size={20} /> : <KeyRound size={20} />}
              </span>
  
              <h1 className="text-3xl font-extrabold tracking-tight">
                {step === 1 ? 'Sign in' : 'Enter your password'}
              </h1>
              <p className="mt-2 leading-relaxed text-muted">
                {step === 1 ? (
                  'Use your company email. You will enter your password next.'
                ) : (
                  <>Enter the password for <span className="break-all font-semibold text-text">{email.trim()}</span>. First time here? Use the temporary password IT sent you.</>
                )}
              </p>
            </div>
  
 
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
  
            {step === 1 ? (
              <form onSubmit={submitEmail} noValidate className="anim-step mt-6 space-y-4">
                <label className="block">
                  <span className="mb-1.5 block font-mono text-xs tracking-wide text-muted">Email</span>
                  <input
                    type="email"
                    required
                    autoFocus
                    autoComplete="username"
                    maxLength={254}
                    spellCheck={false}
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); setError('') }}
                    className={input}
                  />
                </label>
                <button type="submit" disabled={!email.trim()} className={primary}>
                  Continue
                </button>
  
                <div className="flex items-center gap-3 py-1 text-xs text-muted">
                  <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
                </div>
                {providers.microsoft ? (
                  <a
                    href={`${import.meta.env.BASE_URL}api/auth/entra/start`}
                    className="flex w-full items-center justify-center gap-2.5 rounded-ui border border-line bg-card py-3 text-sm font-bold transition hover:border-text hover:bg-hover"
                  >
                    <MicrosoftLogo /> Sign in with Microsoft
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled
                    title="Microsoft sign-in will be switched on by the admin"
                    className="flex w-full cursor-not-allowed items-center justify-center gap-2.5 rounded-ui border border-dashed border-line py-3 text-sm font-bold text-muted"
                  >
                    <MicrosoftLogo /> Sign in with Microsoft
                    <span className="rounded-md bg-hover px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide">Soon</span>
                  </button>
                )}
              </form>
            ) : (
              <form onSubmit={submitCode} className="anim-step mt-6 space-y-4">
                <label className="block">
                  <span className="mb-1.5 block font-mono text-xs tracking-wide text-muted">Password</span>
                  <PasswordInput
                    autoComplete="current-password"
                    autoFocus
                    maxLength={128}
                    disabled={busy}
                    value={code}
                    onChange={(e) => { setCode(e.target.value); setError('') }}
                    className={input}
                  />
                </label>
                <button type="submit" disabled={!code || busy || wait.left > 0} className={primary}>
                  {busy ? <><Loader2 size={16} className="animate-spin" /> Checking…</> : wait.left > 0 ? `Try again in ${clock(wait.left)}` : 'Sign in'}
                </button>
                <button
                  type="button"
                  onClick={back}
                  disabled={busy}
                  className="flex w-full items-center justify-center gap-1.5 text-sm text-muted hover:text-text"
                >
                  <ArrowLeft size={15} /> Use a different email
                </button>
              </form>
            )}
              <p className="mt-6 text-center text-sm leading-relaxed text-muted">
                {step === 2 ? 'Forgot your password? ' : 'No account yet? '}
                <span className="font-semibold text-text">{step === 2 ? 'Email IT for a new one.' : 'Ask IT to add you.'}</span>
              </p>
          </>
          )}

        </div>
      </main>
    </div>
  )
}
