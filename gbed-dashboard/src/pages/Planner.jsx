import clsx from 'clsx'
import { Sparkles } from 'lucide-react'
import BrandLogo from '../components/ui/BrandLogo'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import AiPlanDialog from '../components/planner/AiPlanDialog'
import { ChannelChip, StatusBadge } from '../components/ui/Chip'
import PageHeader from '../components/ui/PageHeader'
import SampleNote from '../components/ui/SampleNote'
import SelectMenu from '../components/ui/SelectMenu'
import { DEMO } from '../config/demo'
import { channels } from '../config/platforms'
import { applyChanges, useApprovalStore } from '../store/approvalStore'
import { uploadCycle as demoCycle, statuses, themeById, themes } from '../data/planner'
import { companyById, companyOf } from '../config/companies'
import { useCompanyStore } from '../store/companyStore'
import { usePlannerStore } from '../store/plannerStore'
import { statusLabel } from '../services/postInsights'
import { dayLabel, todayISO } from '../utils/date'
import usePageState from '../hooks/usePageState'

// Today and later first (soonest at top), then past posts (most recent first).
function byUpcomingFirst(a, b) {
  const today = todayISO()
  const aPast = a.date < today
  const bPast = b.date < today
  if (aPast !== bPast) return aPast ? 1 : -1
  const order = (a.date + a.time).localeCompare(b.date + b.time)
  return aPast ? -order : order
}

// Planner: list of themes, which channels to upload to, and the upload cycle.
export default function Planner() {
  const [theme, setTheme] = usePageState('planner.theme', 'all', (v) => typeof v === 'string')
  const [channel, setChannel] = usePageState('planner.channel', 'all', (v) => typeof v === 'string')
  // Home's number cards link here with ?status=Published etc.
  const [params] = useSearchParams()
  const [status, setStatus] = useState(() => (statuses.includes(params.get('status')) ? params.get('status') : 'all'))
  const [planning, setPlanning] = useState(false)
  const [notice, setNotice] = useState('')
  const company = useCompanyStore((st) => st.company)
  const { added: allAdded, addPosts, removeAiPosts } = usePlannerStore()
  // This company's posts: the demo schedule plus posts added here (e.g. Plan with AI)
  const added = useMemo(() => allAdded.filter((p) => companyOf(p) === company), [allAdded, company])
  const changes = useApprovalStore((st) => st.changes) // approve / reject decisions
  const schedules = useApprovalStore((st) => st.schedules)
  const uploadCycle = useMemo(() => applyChanges([...demoCycle.filter((p) => p.company === company), ...added], changes, schedules), [added, company, changes, schedules])

  const rows = useMemo(
    () => uploadCycle
      .filter((r) => theme === 'all' || r.theme === theme)
      .filter((r) => channel === 'all' || r.channels.includes(channel))
      .filter((r) => status === 'all' || r.status === status)
      .sort(byUpcomingFirst),
    [uploadCycle, theme, channel, status],
  )

  const pill = (active) => clsx(
    'flex items-center gap-2 rounded-ui border px-3 py-1.5 text-sm font-semibold transition',
    active ? 'border-brand bg-brand/10 text-text' : 'border-line text-muted hover:text-text',
  )

  return (
    <>
      <PageHeader
        title="Upload"
        strong="planner"
        subtitle={`Every theme, every channel, and what ${companyById[company].name} posts when.`}
        action={
          <button type="button" onClick={() => setPlanning(true)} className="flex items-center gap-2 rounded-ui bg-brand px-4 py-2.5 text-sm font-bold text-on-brand hover:bg-brand-hover">
            <Sparkles size={15} /> Plan with AI
          </button>
        }
      />

      <div className="space-y-6 p-4 md:p-6">
        <SampleNote>{DEMO ? 'Sample posts are shown because demo data is on (Settings → Demo data). ' : ''}Posts here are a plan: they are not uploaded to any channel. “Plan with AI” writes the post ideas with AI; channels and times follow simple rules.</SampleNote>

        {notice && (
          <p className="flex items-center justify-between rounded-ui border border-good/40 bg-good/10 px-3 py-2 text-sm font-semibold text-good">
            {notice}
            <button type="button" onClick={() => setNotice('')} className="text-xs underline">Dismiss</button>
          </p>
        )}

        {/* 1. Themes */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-bold">Themes</h2>
            {theme !== 'all' && (
              <button type="button" onClick={() => setTheme('all')} className="text-xs font-bold text-brand hover:underline">
                Show all themes
              </button>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
            {themes.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTheme(theme === t.id ? 'all' : t.id)}
                className={clsx(
                  'rounded-2xl border bg-card p-4 text-left transition hover:border-brand',
                  theme === t.id ? 'border-brand ring-1 ring-brand' : 'border-line',
                )}
                style={{ borderTop: `3px solid ${t.color}` }}
              >
                <p className="font-bold">{t.name}</p>
                <p className="mt-1 text-xs text-muted">{t.description}</p>
                <p className="mt-3 inline-block rounded-md bg-hover px-1.5 py-0.5 text-[11px] font-bold text-muted">
                  {uploadCycle.filter((r) => r.theme === t.id).length} planned
                </p>
              </button>
            ))}
          </div>
        </section>

        {/* 2. Channel selector */}
        <section>
          <h2 className="mb-3 font-bold">Upload to</h2>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setChannel('all')} className={pill(channel === 'all')}>All channels</button>
            {channels.map((c) => (
              <button key={c.id} type="button" onClick={() => setChannel(c.id)} className={pill(channel === c.id)}>
                <BrandLogo id={c.id} size={15} title={c.name} />
                {c.name}
              </button>
            ))}
          </div>
        </section>

        {/* 3. Upload cycle */}
        <section className="overflow-hidden rounded-2xl border border-line bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
            <h2 className="font-bold">
              Upload cycle <span className="ml-1 text-sm font-normal text-muted">{rows.length} posts</span>
              {added.length > 0 && (
                <button type="button" onClick={() => { removeAiPosts(company); setNotice('') }} className="ml-3 text-xs font-bold text-danger hover:underline">
                  Remove {added.length} AI-planned
                </button>
              )}
            </h2>
            <SelectMenu
              value={status}
              options={[{ value: 'all', label: 'Every status' }, ...statuses.map((s) => ({ value: s, label: s }))]}
              onChange={setStatus}
              ariaLabel="Status"
              className="w-44"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="text-left font-mono text-[10px] uppercase tracking-wider text-muted">
                  <th className="px-5 py-3 font-normal">When</th>
                  <th className="px-3 py-3 font-normal">Post</th>
                  <th className="px-3 py-3 font-normal">Theme</th>
                  <th className="px-3 py-3 font-normal">Channels</th>
                  <th className="px-5 py-3 font-normal">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-hover/50">
                    <td className="whitespace-nowrap px-5 py-3">
                      <p className={clsx('font-bold', dayLabel(r.date) === 'Today' && 'text-brand')}>{dayLabel(r.date)}</p>
                      <p className="text-xs text-muted">{r.time}</p>
                    </td>
                    <td className="px-3 py-3 font-semibold">
                      {r.title}
                      {r.ai && (
                        <span title={r.why} className="ml-2 inline-flex items-center gap-1 rounded-md bg-brand/15 px-1.5 py-0.5 align-middle text-[10px] font-bold text-brand">
                          <Sparkles size={10} /> AI
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <span className="flex items-center gap-2 whitespace-nowrap text-xs">
                        <span className="h-2 w-2 rounded-full" style={{ background: themeById[r.theme].color }} />
                        {themeById[r.theme].name}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-1">{r.channels.map((c) => <ChannelChip key={c} id={c} />)}</div>
                    </td>
                    <td className="px-5 py-3"><StatusBadge status={statusLabel(r)} /></td>
                  </tr>
                ))}
                {!rows.length && (
                  <tr><td colSpan={5} className="px-5 py-10 text-center text-muted">Nothing matches these filters.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      {planning && (
        <AiPlanDialog
          onClose={() => setPlanning(false)}
          onAdd={(posts) => {
            addPosts(posts, company)
            setPlanning(false)
            setTheme('all'); setChannel('all'); setStatus('all')
            setNotice(`${posts.length} AI-planned posts added to the upload cycle as drafts.`)
          }}
        />
      )}
    </>
  )
}
