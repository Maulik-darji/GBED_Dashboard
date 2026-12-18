import clsx from 'clsx'
import { CheckCircle2, CircleDashed, ExternalLink, Link2, Loader2, PlugZap, Unlink, XCircle } from 'lucide-react'
import { useState } from 'react'
import BrandLogo from '../ui/BrandLogo'
import { Card, CardHeader } from '../ui/Card'
import { checkAccount, disconnectLinkedIn, linkedInConnectUrl } from '../../services/social'

// One row per platform: are its settings filled in, and does the token really
// work? "Check" asks the platform whose account it is; nothing is posted.
// LinkedIn can also be connected from here with LinkedIn's own sign-in.
export default function Connections({ platforms, isAdmin, onChanged }) {
  const [checks, setChecks] = useState({})
  const [unlinking, setUnlinking] = useState(false)

  const disconnect = async () => {
    if (!window.confirm('Disconnect LinkedIn? Scheduled LinkedIn posts will fail until you connect again.')) return
    setUnlinking(true)
    try {
      await disconnectLinkedIn()
      setChecks((c) => ({ ...c, linkedin: undefined }))
      onChanged?.()
    } catch (err) {
      setChecks((c) => ({ ...c, linkedin: { ok: false, error: err.message } }))
    } finally {
      setUnlinking(false)
    }
  }

  const check = async (id) => {
    setChecks((c) => ({ ...c, [id]: { busy: true } }))
    try {
      const r = await checkAccount(id)
      setChecks((c) => ({ ...c, [id]: r }))
    } catch (err) {
      setChecks((c) => ({ ...c, [id]: { ok: false, error: err.message } }))
    }
  }

  return (
    <Card>
      <CardHeader title="Connected accounts" note="settings live in .env.local on this Mac" />
      <ul className="divide-y divide-line">
        {platforms.map((p) => {
          const c = checks[p.id]
          const conn = p.connection // LinkedIn only: { canConnect, connected, expired, name, daysLeft }
          return (
            <li key={p.id} className="flex flex-wrap items-start gap-3 py-3">
              <BrandLogo id={p.id} size={22} title={p.name} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-sm font-bold">
                  {p.name}
                  {p.ready ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-good/15 px-1.5 py-0.5 text-[11px] text-good"><CheckCircle2 size={12} /> Settings filled in</span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-md bg-hover px-1.5 py-0.5 text-[11px] text-muted"><CircleDashed size={12} /> Not connected</span>
                  )}
                </p>
                {conn?.connected && (
                  <p className="mt-1 text-xs text-muted">
                    Connected as <span className="font-bold text-text">{conn.name}</span> · token runs out in{' '}
                    <span className={clsx('font-bold', conn.daysLeft <= 7 ? 'text-warn' : 'text-text')}>{conn.daysLeft} day{conn.daysLeft === 1 ? '' : 's'}</span>
                  </p>
                )}
                {!p.ready && (
                  p.hint ? (
                    <p className="mt-1 text-xs text-muted">Not connected: {p.hint}{p.hint.includes('.env.local') && <>, then restart <span className="font-mono">npm run dev</span></>}.</p>
                  ) : (
                    <p className="mt-1 text-xs text-muted">Add <span className="font-mono">{p.missing.join(', ')}</span> to .env.local, then restart <span className="font-mono">npm run dev</span>.</p>
                  )
                )}
                {p.costNote && <p className="mt-1 text-xs text-muted">{p.costNote}</p>}
                {c && !c.busy && (
                  c.ok ? (
                    <p className="mt-1 text-xs text-good">
                      Token works: posts go to <a href={c.account.url} target="_blank" rel="noreferrer noopener" className="font-bold underline">{c.account.name} <ExternalLink size={11} className="inline" /></a>
                    </p>
                  ) : (
                    <p className="mt-1 flex items-start gap-1 text-xs text-danger"><XCircle size={13} className="mt-px shrink-0" /> {c.error}</p>
                  )
                )}
              </div>
              {conn && isAdmin && conn.canConnect && (
                <a
                  href={linkedInConnectUrl()}
                  className="flex items-center gap-1.5 rounded-ui bg-brand px-3 py-1.5 text-xs font-bold text-white transition hover:opacity-90"
                >
                  <Link2 size={13} /> {conn.connected || conn.expired ? 'Reconnect' : 'Connect LinkedIn'}
                </a>
              )}
              {conn && isAdmin && (conn.connected || conn.expired) && (
                <button
                  type="button"
                  onClick={disconnect}
                  disabled={unlinking}
                  title="Forget the saved LinkedIn token"
                  className="flex items-center gap-1.5 rounded-ui border border-line px-3 py-1.5 text-xs font-bold transition hover:bg-hover disabled:opacity-40"
                >
                  {unlinking ? <Loader2 size={13} className="animate-spin" /> : <Unlink size={13} />} Disconnect
                </button>
              )}
              <button
                type="button"
                onClick={() => check(p.id)}
                disabled={!p.ready || c?.busy}
                className={clsx('flex items-center gap-1.5 rounded-ui border border-line px-3 py-1.5 text-xs font-bold transition hover:bg-hover disabled:opacity-40')}
              >
                {c?.busy ? <Loader2 size={13} className="animate-spin" /> : <PlugZap size={13} />} Check
              </button>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
