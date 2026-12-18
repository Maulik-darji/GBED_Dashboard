import clsx from 'clsx'
import { CheckCircle2, CircleDashed, Database, Gauge, KeyRound, Loader2, PlugZap, RefreshCw, ShieldCheck, Sparkles } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { api } from '../../services/api'
import BrandLogo from '../ui/BrandLogo'

// Settings → Integrations (admin only).
// Shows which connections have their keys set on the server. Keys are entered
// ONLY in the hosting settings (Vercel → Environment Variables), never in this
// page: the browser is told "set" or "missing" and the variable names, nothing more.
const items = [
  { id: 'database', name: 'Database', sub: 'Supabase (Pro plan)', icon: Database, note: 'Stores posts, media, approvals and the team directory. Row Level Security on every table.' },
  { id: 'microsoft', name: 'Microsoft Entra ID', sub: 'Single sign-on via Supabase Auth', icon: ShieldCheck, note: 'Staff sign in with their Patel Infra Microsoft account. Only listed domains and directory members get in.' },
  { id: 'linkedin', name: 'LinkedIn', sub: 'Community Management API', brand: 'linkedin' },
  { id: 'meta', name: 'Facebook + Instagram', sub: 'Meta Graph API', brand: 'facebook' },
  { id: 'youtube', name: 'YouTube', sub: 'Data + Analytics API', brand: 'youtube' },
  { id: 'x', name: 'X', sub: 'X API v2 (pay per use)', brand: 'x' },
  { id: 'ai', name: 'AI writing', sub: 'Groq, or Claude as a backup', icon: Sparkles, note: 'Writes drafts in AI Poster and post ideas in Plan with AI.' },
  { id: 'plugin', name: 'Claude plugin', sub: 'Claude or ChatGPT adds posts', icon: PlugZap, note: 'Posts it adds wait in AI Poster → To review. It can never publish. Remove the key to switch it off.' },
  { id: 'rateLimitStore', name: 'Shared rate limiting', sub: 'Upstash Redis', icon: Gauge, note: 'Shares sign-in attempt limits across all server instances. Recommended for production.' },
]

const rupees = (n) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

// What AI has cost so far, next to the limits the server stops at
function AiSpending({ usage }) {
  if (!usage) return <p className="mt-3 text-xs text-danger">The AI spending could not be read. AI stays paused until it can.</p>
  const rows = [['Today', usage.dayInr, usage.dayLimitInr], ['This month', usage.monthInr, usage.monthLimitInr]]
  return (
    <div className="mt-3 space-y-2 rounded-lg border border-line bg-page p-3">
      {rows.map(([label, used, max]) => (
        <div key={label}>
          <p className="flex justify-between text-xs"><span className="text-muted">{label}</span><span className="font-bold">{rupees(used)} of {rupees(max)}</span></p>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-hover">
            <div className={clsx('h-full rounded-full', used >= max * 0.8 ? 'bg-danger' : 'bg-good')} style={{ width: `${max ? Math.min(100, (used / max) * 100) : 100}%` }} />
          </div>
        </div>
      ))}
      <p className="text-[11px] leading-relaxed text-muted">{usage.dayCalls} of {usage.maxCalls} requests today. Estimated on the high side. AI stops when a limit is reached.</p>
    </div>
  )
}

function Status({ state }) {
  if (!state) return <span className="h-5 w-16 animate-pulse rounded-md bg-hover" />
  return state.ready ? (
    <span className="flex items-center gap-1 rounded-md bg-good/10 px-2 py-0.5 text-[11px] font-bold text-good"><CheckCircle2 size={12} /> Connected</span>
  ) : (
    <span className="flex items-center gap-1 rounded-md bg-hover px-2 py-0.5 text-[11px] font-bold text-muted"><CircleDashed size={12} /> Not set up</span>
  )
}

export default function Integrations() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const fetchStatus = useCallback(
    () => api('/integrations/status')
      .then((d) => { setData(d); setError('') })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false)),
    [],
  )

  useEffect(() => { fetchStatus() }, [fetchStatus])

  const load = () => {
    setLoading(true)
    fetchStatus()
  }

  return (
    <div className="space-y-4">
      <section className="flex flex-wrap items-start gap-3 rounded-2xl border border-line bg-card p-5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand/15 text-brand"><KeyRound size={18} /></span>
        <div className="min-w-0 flex-1">
          <p className="font-bold">Keys stay on the server</p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">
            API keys, database passwords and sign-in secrets are added in <span className="font-semibold text-text">Vercel → Project → Settings → Environment Variables</span>,
            never here and never in the code. This page only shows whether each one is set. The full list with notes is in <code className="rounded bg-hover px-1">.env.example</code>.
          </p>
        </div>
        <button type="button" onClick={load} disabled={loading} className="flex items-center gap-1.5 rounded-ui border border-line px-3 py-2 text-xs font-bold hover:bg-hover disabled:opacity-50">
          {loading ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />} Check again
        </button>
      </section>

      {error && <p role="alert" className="anim-pop rounded-ui bg-danger-bg px-3 py-2.5 text-sm text-danger">{error}</p>}

      <div className="anim-stagger grid gap-3 md:grid-cols-2">
        {items.map(({ id, name, sub, icon: Icon, brand, note }) => {
          const state = data?.[id]
          return (
            <section
              key={id}
              className={clsx(
                'rounded-2xl border bg-card p-4 transition hover:-translate-y-0.5 hover:shadow-[0_12px_30px_-18px_rgba(22,19,15,0.35)]',
                state?.ready ? 'border-good/40' : 'border-line',
              )}
            >
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-hover">
                  {brand ? <BrandLogo id={brand} size={20} /> : <Icon size={17} />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold leading-tight">{name}</p>
                  <p className="mt-0.5 text-xs leading-tight text-muted">{sub}</p>
                </div>
                <Status state={state} />
              </div>
              {note && <p className="mt-3 text-xs leading-relaxed text-muted">{note}</p>}
              {id === 'ai' && state?.ready && <AiSpending usage={state.usage} />}
              {state && !state.ready && state.missing.length > 0 && (
                <div className="mt-3 rounded-lg border border-dashed border-line bg-page p-2.5">
                  <p className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-muted">Add in Vercel</p>
                  <div className="flex flex-wrap gap-1.5">
                    {state.missing.map((k) => <code key={k} className="rounded-md bg-hover px-1.5 py-0.5 text-[11px]">{k}</code>)}
                  </div>
                </div>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}
