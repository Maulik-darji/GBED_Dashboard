import clsx from 'clsx'
import { Check, ChevronDown, ExternalLink, FlaskConical, Loader2, Pencil, RotateCcw, Send, Trash2, Undo2, X, Zap } from 'lucide-react'
import { useState } from 'react'
import BrandLogo from '../ui/BrandLogo'
import { Card, CardHeader } from '../ui/Card'
import { STATUS, decidePost, publishNow } from '../../services/social'

const tabs = [
  { id: 'waiting', label: 'Waiting for approval', match: (p) => p.status === 'waiting' },
  { id: 'scheduled', label: 'Scheduled', match: (p) => p.status === 'approved' || p.status === 'publishing' },
  { id: 'done', label: 'Posted', match: (p) => p.status === 'published' || p.status === 'partial' },
  { id: 'failed', label: 'Failed', match: (p) => p.status === 'failed' },
  { id: 'tests', label: 'Test runs', match: (p) => p.status === 'tested' },
  { id: 'drafts', label: 'Drafts', match: (p) => p.status === 'draft' },
  { id: 'all', label: 'All', match: () => true },
]

const when = (iso) => (iso ? new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '')

const isAhead = (p) => Boolean(p.scheduledAt) && new Date(p.scheduledAt) > new Date()
const hasLive = (p) => Object.values(p.results || {}).some((r) => r?.status === 'published')

export default function Queue({ posts, platforms, isAdmin, me, onChanged, onEdit }) {
  const [tab, setTab] = useState('waiting')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [open, setOpen] = useState(null)
  const names = Object.fromEntries(platforms.map((p) => [p.id, p.name]))
  const shown = posts.filter(tabs.find((t) => t.id === tab).match)

  const run = async (key, fn) => {
    setBusy(key)
    setError('')
    try {
      onChanged(await fn())
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  const act = (p, action) => {
    if (action === 'reject') {
      const why = window.prompt('What should be changed? (the writer sees this)')
      if (why === null) return
      return run(`${p.id}:reject`, () => decidePost(p.id, 'reject', why))
    }
    if (action === 'delete' && !window.confirm('Delete this post from the dashboard?')) return
    if (action === 'real' && !window.confirm(`Post this for real to ${p.channels.map((c) => names[c]).join(', ')}?`)) return
    if (action === 'publish' || action === 'real') {
      // No clear answer last time: it may be live already
      const unclear = p.channels.filter((c) => p.results?.[c]?.uncertain || (p.interrupted && p.results?.[c]?.status !== 'published'))
      if (unclear.length && !window.confirm(`It may already be live on ${unclear.map((c) => names[c]).join(', ')}. Have you checked that it is NOT there? Retrying posts it again.`)) return
      return run(`${p.id}:${action}`, () => publishNow(p.id, action === 'real', unclear.length > 0))
    }
    if (action === 'approve' && !p.dryRun && !isAhead(p) && !window.confirm(`${p.scheduledAt ? 'Its time has passed, so it' : 'It has no posting time, so it'} goes out straight away to ${p.channels.map((c) => names[c]).join(', ')}. Approve?`)) return
    return run(`${p.id}:${action}`, () => decidePost(p.id, action, '', p.history?.length))
  }


  return (
    <Card>
      <CardHeader title="Posting queue" note="refreshes every 10 seconds" />
      <div className="mb-4 flex flex-wrap gap-1 rounded-ui border border-line bg-page p-1">
        {tabs.map((t) => {
          const n = posts.filter(t.match).length
          return (
            <button key={t.id} type="button" onClick={() => setTab(t.id)}
              className={clsx('rounded-lg px-3 py-1.5 text-xs font-semibold', tab === t.id ? 'bg-card text-text shadow-sm' : 'text-muted hover:text-text')}>
              {t.label} <span className="font-mono">{n}</span>
            </button>
          )
        })}
      </div>

      {error && <p role="alert" className="mb-3 rounded-ui bg-danger-bg px-3 py-2 text-sm text-danger">{error}</p>}

      {!shown.length ? (
        <p className="py-10 text-center text-sm text-muted">Nothing here yet.</p>
      ) : (
        <ul className="divide-y divide-line">
          {shown.map((p) => {
            const st = STATUS[p.status] || STATUS.draft
            const mine = p.createdBy === me
            const expanded = open === p.id
            return (
              <li key={p.id} className="py-4">
                <div className="flex flex-wrap items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-bold">
                      {p.title || p.text.slice(0, 60) || 'Untitled post'}
                      <span className={clsx('rounded-md px-2 py-0.5 text-[11px] font-bold', st.style)}>{st.label}</span>
                      {p.dryRun && <span className="inline-flex items-center gap-1 rounded-md bg-info/10 px-1.5 py-0.5 text-[11px] text-info"><FlaskConical size={11} /> test</span>}
                    </p>
                    <p className="mt-0.5 line-clamp-2 whitespace-pre-line text-xs text-muted">{p.variants?.[p.channels[0]]?.text ?? p.text}</p>
                    <p className="mt-1 text-[11px] text-muted">
                      By {p.createdByName} · {when(p.createdAt)}
                      {p.status === 'approved' && <> · goes out <b className="text-text">{p.scheduledAt ? when(p.scheduledAt) : 'with the next scheduler run'}</b></>}
                      {p.approval && <> · approved by {p.approval.byName}</>}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {p.channels.map((c) => <Result key={c} id={c} name={names[c]} r={p.results?.[c]} />)}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {p.status === 'draft' && <ActionButton busy={busy} onAct={act} p={p} action="submit" icon={Send}>Send for approval</ActionButton>}
                  {isAdmin && ['waiting', 'draft'].includes(p.status) && <ActionButton busy={busy} onAct={act} p={p} action="approve" icon={Check} tone="primary">Approve{isAhead(p) ? ' & schedule' : ' & post'}</ActionButton>}
                  {isAdmin && ['waiting', 'approved'].includes(p.status) && <ActionButton busy={busy} onAct={act} p={p} action="reject" icon={Undo2}>Send back</ActionButton>}
                  {isAdmin && p.status === 'approved' && <ActionButton busy={busy} onAct={act} p={p} action="publish" icon={Zap}>{p.dryRun ? 'Test now' : 'Post now'}</ActionButton>}
                  {isAdmin && ['failed', 'partial'].includes(p.status) && <ActionButton busy={busy} onAct={act} p={p} action="publish" icon={RotateCcw} tone="primary">Retry failed platforms</ActionButton>}
                  {isAdmin && p.status === 'tested' && <ActionButton busy={busy} onAct={act} p={p} action="real" icon={Zap} tone="primary">Post for real</ActionButton>}
                  {p.status === 'approved' && (isAdmin || mine) && <ActionButton busy={busy} onAct={act} p={p} action="cancel" icon={X}>Cancel schedule</ActionButton>}
                  {((['draft', 'waiting', 'approved'].includes(p.status) && (isAdmin || mine)) || (isAdmin && p.status === 'failed' && !hasLive(p))) && (
                    <button type="button" onClick={() => onEdit(p)} className="flex items-center gap-1 rounded-ui border border-line px-2.5 py-1.5 text-xs font-bold hover:bg-hover"><Pencil size={13} /> Edit</button>
                  )}
                  <span className="flex-1" />
                  <button type="button" onClick={() => setOpen(expanded ? null : p.id)} className="flex items-center gap-1 rounded-ui px-2 py-1.5 text-xs font-bold text-muted hover:text-text">
                    Details <ChevronDown size={13} className={clsx('transition', expanded && 'rotate-180')} />
                  </button>
                  {p.status !== 'publishing' && !hasLive(p) && (isAdmin || mine) && <ActionButton busy={busy} onAct={act} p={p} action="delete" icon={Trash2} tone="danger" />}
                </div>

                {expanded && <Details p={p} names={names} />}
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

function ActionButton({ p, action, icon: Icon, children, tone, busy, onAct }) {
  const label = children || (action === 'delete' ? 'Delete' : undefined)
  return (
    <button type="button" onClick={() => onAct(p, action)} disabled={Boolean(busy)} aria-label={children ? undefined : label}
      className={clsx('flex items-center gap-1 rounded-ui px-2.5 py-1.5 text-xs font-bold transition disabled:opacity-40',
        tone === 'primary' ? 'bg-brand text-on-brand hover:bg-brand-hover' : tone === 'danger' ? 'text-muted hover:bg-danger-bg hover:text-danger' : 'border border-line hover:bg-hover')}>
      {busy === `${p.id}:${action}` ? <Loader2 size={13} className="animate-spin" /> : <Icon size={13} />} {children}
    </button>
  )
}

// One small badge per platform: logo plus what happened there
function Result({ id, name, r }) {
  const tone = !r ? 'border-line' : r.status === 'published' || r.status === 'tested' ? 'border-good/50 bg-good/10' : 'border-danger/50 bg-danger-bg'
  const body = (
    <span title={r ? `${name}: ${r.status}${r.error ? ` — ${r.error}` : ''}` : name} className={clsx('inline-flex items-center gap-1 rounded-md border p-1 text-[11px] font-bold', tone)}>
      <BrandLogo id={id} size={15} title={name} />
      {r?.status === 'published' && <ExternalLink size={11} />}
    </span>
  )
  return r?.url ? <a href={r.url} target="_blank" rel="noreferrer noopener">{body}</a> : body
}

// What happened on each platform, and the post's history
function Details({ p, names }) {
  return (
    <div className="mt-3 grid gap-3 lg:grid-cols-2">
      <div className="space-y-2">
        {p.channels.map((c) => {
          const r = p.results?.[c]
          return (
            <div key={c} className="rounded-ui border border-line bg-page p-3 text-xs">
              <p className="mb-1 flex items-center gap-1.5 font-bold"><BrandLogo id={c} size={13} title={names[c]} /> {names[c]}
                <span className="font-normal text-muted">{r ? `· ${r.status}${r.attempts > 1 ? ` (try ${r.attempts})` : ''} · ${when(r.at)}` : '· not run yet'}</span>
              </p>
              {r?.url && <a href={r.url} target="_blank" rel="noreferrer noopener" className="break-all font-semibold text-info underline">{r.url}</a>}
              {r?.error && <p className="text-danger">{r.error}</p>}
              {r?.account && <p className="text-good">Account checked: {r.account.name}</p>}
              {r?.warnings?.length > 0 && <p className="text-warn">{r.warnings.join(' ')}</p>}
              {r?.request && (
                <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded bg-card p-2 font-mono text-[11px] text-muted">{`${r.request.endpoint}\n${JSON.stringify(r.request.body, null, 2)}`}</pre>
              )}
            </div>
          )
        })}
      </div>
      <ol className="space-y-1.5 rounded-ui border border-line bg-page p-3 text-xs">
        {(p.history || []).slice().reverse().map((h, i) => (
          <li key={i}>
            <span className="font-mono text-muted">{when(h.at)}</span> · <b>{h.byName}</b> {h.what}
            {h.comment && <span className="block pl-3 text-muted">“{h.comment}”</span>}
          </li>
        ))}
      </ol>
    </div>
  )
}
