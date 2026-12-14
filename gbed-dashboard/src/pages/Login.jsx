import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import {
  AlertCircle, ArrowLeft, BarChart3, CalendarClock, FileSearch, KeyRound,
  Mail, ShieldCheck,
} from 'lucide-react'
import { useAuthStore } from '../store/authStore'
import logo from '../assets/patel-logo-light.png'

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
      <div className="pointer-events-none absolute -bottom-40 right-[-10%] h-[440px] w-[440px] rounded-full bg-[radial-gradient(circle,rgba(245,130,32,0.22),transparent_65%)]" />

      <img src={logo} alt="Patel" className="relative h-7 w-auto self-start" />

      <div className="relative my-auto">
        <h2 className="text-[2rem] font-extrabold leading-[1.15] tracking-tight">
          Audits and social media,
          <br />
          automated end to end.
        </h2>

        <ol className="mt-8">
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
  const login = useAuthStore((s) => s.login)
  const hasAccount = useAuthStore((s) => s.hasAccount)
  const navigate = useNavigate()
  const location = useLocation()
  const from = location.state?.from?.pathname || '/master' // land on Master Home after sign-in

  const [step, setStep] = useState(1)
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')

  if (user) return <Navigate to={from} replace />

  const submitEmail = (e) => {
    e.preventDefault()
    if (!hasAccount(email)) return setError('No account found for this email.')
    setError('')
    setStep(2)
  }

  const submitCode = (e) => {
    e.preventDefault()
    const res = login(email, code)
    if (!res.ok) {
      setCode('')
      return setError('That code is not correct. Try again.')
    }
    navigate(from, { replace: true })
  }

  const back = () => {
    setStep(1)
    setCode('')
    setError('')
  }

  const input =
    'w-full rounded-ui border border-line bg-card px-4 py-3 text-text outline-none transition focus:border-text focus:ring-1 focus:ring-text'
  const primary =
    'w-full rounded-ui bg-brand py-3 text-sm font-bold text-on-brand transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-40'

  return (
    <div className="flex min-h-screen bg-page">
      <BrandPanel />

      <main className="flex flex-1 flex-col items-center justify-center px-5 py-10">
        {/* logo for small screens, where the brand panel is hidden */}
        <div className="mb-8 rounded-xl bg-[#141210] px-5 py-3 lg:hidden">
          <img src={logo} alt="Patel" className="h-7 w-auto" />
        </div>

        <div className="w-full max-w-md rounded-3xl border border-line bg-card p-9 shadow-[0_20px_60px_-25px_rgba(22,19,15,0.25)]">
          <div className="mb-7 flex items-center gap-2">
            <span className="h-1.5 w-9 rounded-full bg-brand" />
            <span className={`h-1.5 w-9 rounded-full ${step === 2 ? 'bg-brand' : 'bg-line'}`} />
            <span className="ml-2 text-sm text-muted">Step {step} of 2</span>
          </div>

          <span className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-brand/15 text-brand">
            {step === 1 ? <Mail size={20} /> : <KeyRound size={20} />}
          </span>

          <h1 className="text-3xl font-extrabold tracking-tight">
            {step === 1 ? 'Sign in' : 'Enter your code'}
          </h1>
          <p className="mt-2 leading-relaxed text-muted">
            {step === 1 ? (
              'Use the email of your GBED account. You will enter your sign-in code next.'
            ) : (
              <>Enter the sign-in code for <span className="font-semibold text-text">{email}</span>.</>
            )}
          </p>

          {error && (
            <div role="alert" className="mt-5 flex items-center gap-2 rounded-ui bg-danger-bg px-3 py-2.5 text-sm text-danger">
              <AlertCircle size={16} className="shrink-0" /> {error}
            </div>
          )}

          {step === 1 ? (
            <form onSubmit={submitEmail} className="mt-6 space-y-4">
              <label className="block">
                <span className="mb-1.5 block font-mono text-xs tracking-wide text-muted">Email</span>
                <input
                  type="email"
                  required
                  autoFocus
                  autoComplete="username"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setError('') }}
                  className={input}
                />
              </label>
              <button type="submit" disabled={!email.trim()} className={primary}>
                Continue
              </button>
            </form>
          ) : (
            <form onSubmit={submitCode} className="mt-6 space-y-4">
              <label className="block">
                <span className="mb-1.5 block font-mono text-xs tracking-wide text-muted">Sign-in code</span>
                <input
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  maxLength={6}
                  value={code}
                  onChange={(e) => { setCode(e.target.value.replace(/\D/g, '')); setError('') }}
                  className={`${input} text-center font-mono text-xl tracking-[0.5em]`}
                />
              </label>
              <button type="submit" disabled={code.length !== 6} className={primary}>
                Sign in
              </button>
              <button
                type="button"
                onClick={back}
                className="flex w-full items-center justify-center gap-1.5 text-sm text-muted hover:text-text"
              >
                <ArrowLeft size={15} /> Use a different email
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  )
}
