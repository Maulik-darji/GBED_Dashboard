import clsx from 'clsx'
import { AlertCircle, ClipboardCheck, Database, Lock, PlugZap, ShieldCheck, Users } from 'lucide-react'
import { useEffect } from 'react'
import Integrations from '../components/settings/Integrations'
import PeoplePanel from '../components/settings/PeoplePanel'
import PageHeader from '../components/ui/PageHeader'
import { groupCompanies } from '../config/companies'
import { DEMO, setDemoData } from '../config/demo'
import { navItems } from '../config/navigation'
import { useDirectoryStore } from '../store/directoryStore'
import { useApprovalStore } from '../store/approvalStore'
import { usePermissionStore } from '../store/permissionStore'
import usePageState from '../hooks/usePageState'

const roles = [
  { id: 'admin', name: 'Admin', who: 'Shreyash Sir', color: 'var(--brand)', description: 'Tracks the whole dashboard. Can open every page and change who sees what.' },
  { id: 'team', name: 'GBED Team', who: 'GBED team members', color: 'var(--info)', description: 'Works on research, posts and the planner. Sees only the pages the admin allows.' },
]

const tabs = [
  { id: 'roles', label: 'Roles', icon: ShieldCheck },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'approvers', label: 'Approvers', icon: ClipboardCheck },
  { id: 'integrations', label: 'Integrations', icon: PlugZap },
  { id: 'demo', label: 'Demo data', icon: Database },
]

const panels = { roles: Roles, users: PeoplePanel, approvers: Approvers, integrations: Integrations, demo: DemoData }

export function Toggle({ on, disabled, onClick, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={clsx(
        'relative h-6 w-11 shrink-0 rounded-full transition disabled:cursor-not-allowed disabled:opacity-50',
        on ? 'bg-brand' : 'bg-line',
      )}
    >
      <span className={clsx('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition', on ? 'left-[22px]' : 'left-0.5')} />
    </button>
  )
}

function Roles() {
  const [selected, setSelected] = usePageState('settings.role', 'team', (v) => roles.some((r) => r.id === v))
  const { can, toggleRole, people, status, error } = usePermissionStore()
  usePermissionStore((s) => s.access) // re-render on change
  const role = roles.find((r) => r.id === selected)
  const count = (id) => navItems.filter((i) => can(id, i.key)).length
  const active = people.filter((u) => u.status === 'active')
  const exceptions = Object.keys(usePermissionStore((s) => s.access.users)).length

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2">
        {roles.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => setSelected(r.id)}
            className={clsx('rounded-2xl border bg-card p-4 text-left transition', selected === r.id ? 'border-text' : 'border-line hover:border-muted')}
            style={{ borderTop: `3px solid ${r.color}` }}
          >
            <p className="font-bold">{r.name}</p>
            <p className="mt-1 text-xs text-muted">{r.description}</p>
            <p className="mt-3 flex gap-1.5">
              <span className="rounded-md bg-hover px-1.5 py-0.5 text-[11px] font-bold text-muted">{count(r.id)} of {navItems.length} pages</span>
              <span className="rounded-md bg-hover px-1.5 py-0.5 text-[11px] font-bold text-muted">
                {active.filter((u) => u.role === r.id).length} {active.filter((u) => u.role === r.id).length === 1 ? 'user' : 'users'}
              </span>
            </p>
          </button>
        ))}
      </div>

      <section className="rounded-2xl border border-line bg-card p-5">
        <h3 className="font-bold">What {role.name} can open</h3>
        <p className="mb-4 text-xs text-muted">
          {role.id === 'admin'
            ? 'Admin always has full access. This can’t be changed.'
            : `What this role can open by default, and what new members get.${exceptions ? ` ${exceptions} ${exceptions === 1 ? 'person has' : 'people have'} their own exceptions — see Users.` : ' To give one person more or less, use Users.'}`}
        </p>
        {error && <p role="alert" className="mb-3 flex items-center gap-2 rounded-ui bg-danger-bg px-3 py-2 text-sm text-danger"><AlertCircle size={15} /> {error}</p>}
        <ul className="divide-y divide-line">
          {navItems.map(({ key, label, icon: Icon, adminOnly }) => {
            const locked = role.id === 'admin' || adminOnly
            return (
              <li key={key} className="flex items-center gap-3 py-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-hover"><Icon size={15} /></span>
                <span className="flex-1">
                  <span className="block text-sm font-semibold">{label}</span>
                  {adminOnly && <span className="flex items-center gap-1 text-xs text-muted"><Lock size={11} /> Admin only</span>}
                </span>
                <Toggle
                  on={can(role.id, key)}
                  disabled={locked || status !== 'ready'}
                  onClick={() => toggleRole(role.id, key)}
                  label={`${label} for ${role.name}`}
                />
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}

// Who approves posts for each group company. They get the notification when a
// post is sent for approval, and it waits in their Approvals page.
function Approvers() {
  const { approverFor, setApprover, resetDemo, changes } = useApprovalStore()
  const users = useDirectoryStore((s) => s.people)
  const decided = Object.keys(changes).length
  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-2xl border border-line bg-card">
        <div className="border-b border-line px-5 py-4">
          <p className="font-bold">Post approvers</p>
          <p className="mt-0.5 text-xs text-muted">When someone sends a post for approval, this person gets a notification in the bell and sees it on their Approvals page. Admins can always approve too.</p>
        </div>
        <div className="divide-y divide-line">
          {groupCompanies.map((c) => (
            <label key={c.id} className="flex items-center gap-3 px-5 py-3">
              <span className="flex h-7 min-w-12 items-center justify-center rounded-md bg-hover px-1.5 font-mono text-[10px] font-bold">{c.short}</span>
              <span className="flex-1 text-sm font-semibold">{c.name}</span>
              <select
                value={approverFor(c.id)}
                onChange={(e) => setApprover(c.id, e.target.value)}
                aria-label={`Approver for ${c.name}`}
                className="w-56 rounded-ui border border-line bg-page px-3 py-2 text-sm outline-none focus:border-brand"
              >
                {users.map((u) => <option key={u.id} value={u.email}>{u.name} · {u.department}</option>)}
              </select>
            </label>
          ))}
        </div>
      </section>
      <p className="text-xs text-muted">
        Email and WhatsApp alerts need the backend; for now notifications show inside the dashboard.
        {decided > 0 && (
          <> · <button type="button" onClick={resetDemo} className="font-semibold text-brand hover:underline">Undo the {decided} approval decision{decided === 1 ? '' : 's'} made in this demo</button></>
        )}
      </p>
    </div>
  )
}

// Demo data on/off (config/demo.js). Off by default, so every page shows only
// real data; on adds a small sample set for trying the pages out.
const demoContents = [
  ['Posts', '25 sample posts: 13 for Patel Infrastructure, 4 each for Patel Bridge Nirman, Patel Concretech and VG Patel Foundation'],
  ['Dashboard', 'Followers, views and engagement worked out from those posts'],
  ['AI Poster', '7 sample drafts'],
  ['Media Collector', '8 sample site photos'],
  ['Audit', '10 findings and 11 passed checks'],
  ['AI Researcher', 'Competitor posts and 3 positioning ideas'],
  ['Notifications', '3 sample messages in the bell'],
]

function DemoData() {
  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-2xl border border-line bg-card">
        <div className="flex items-start gap-4 border-b border-line px-5 py-4">
          <div className="flex-1">
            <p className="font-bold">Show demo data</p>
            <p className="mt-0.5 text-xs text-muted">
              {DEMO
                ? 'On: pages show sample data next to your real data. Sample numbers are made up.'
                : 'Off: pages show only real data, so an empty page means nothing real is there yet.'}
              {' '}Saved in this browser. Changing it reloads the page.
            </p>
          </div>
          <Toggle on={DEMO} onClick={() => setDemoData(!DEMO)} label="Show demo data" />
        </div>
        <div className="px-5 py-4">
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">What it adds</p>
          <ul className="space-y-1.5 text-sm">
            {demoContents.map(([what, detail]) => (
              <li key={what}><span className="font-semibold">{what}:</span> <span className="text-muted">{detail}</span></li>
            ))}
          </ul>
        </div>
      </section>
      <p className="text-xs text-muted">
        Never touched: posts in Auto-post, files you upload, drafts you save, AI-planned posts, people and access settings.
      </p>
    </div>
  )
}

// Settings: RBAC control. Admin only.
export default function Settings() {
  const [tab, setTab] = usePageState('settings.tab', 'roles', (v) => tabs.some((t) => t.id === v))
  const Panel = panels[tab]
  const load = usePermissionStore((s) => s.load)
  const waiting = usePermissionStore((s) => s.people.filter((p) => p.status === 'pending').length)
  useEffect(() => { load() }, [load])
  return (
    <>
      <PageHeader title="Settings &" strong="access" subtitle="Roles, people and connections. Approve new accounts and decide who can open which page." />
      <div className="flex flex-col gap-4 p-4 md:flex-row md:p-6">
        <nav className="h-fit shrink-0 rounded-2xl border border-line bg-card p-1.5 md:w-48">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={clsx('flex w-full items-center gap-2.5 rounded-ui px-3 py-2.5 text-sm transition',
                tab === id ? 'bg-hover font-bold' : 'text-muted hover:text-text')}
            >
              <Icon size={15} /> {label}
              {id === 'users' && waiting > 0 && <span className="ml-auto rounded-full bg-brand px-1.5 text-[11px] font-bold text-on-brand">{waiting}</span>}
            </button>
          ))}
        </nav>
        <div key={tab} className="anim-page min-w-0 flex-1"><Panel /></div>
      </div>
    </>
  )
}
