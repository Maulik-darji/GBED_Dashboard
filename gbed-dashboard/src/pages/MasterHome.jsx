import { ArrowRight, BookOpenCheck, ClipboardList, Database, LayoutGrid } from 'lucide-react'
import { Link } from 'react-router-dom'
import logoDark from '../assets/patel-logo-dark.png'
import logoLight from '../assets/patel-logo-light.png'
import { useThemeStore } from '../store/themeStore'

// The 4 Patel Infra modules. `to` is where the card goes (a page here, or a full
// https:// address for another site); no `to` = not built yet.
const sections = [
  { id: 'sop', title: 'SOP', subtitle: 'Standard operating procedures', icon: BookOpenCheck },
  { id: 'sap', title: 'SAP', subtitle: 'Purchase orders, stock and approvals', icon: Database },
  { id: 'gbed', title: 'GBED', subtitle: 'Social media and audit automation', icon: LayoutGrid, to: '/' },
  { id: 'mom', title: 'MOM Tracker', subtitle: 'Minutes of meetings and action points', icon: ClipboardList, to: 'https://mom-tracker.lc.webdevprojects.cloud/settings/templates' },
]

function SectionCard({ title, subtitle, icon: Icon, to }) {
  const body = (
    <>
      <span className="grid size-14 place-items-center rounded-2xl bg-brand/10 text-brand">
        <Icon size={26} />
      </span>
      <span className="mt-6 block text-2xl font-extrabold">{title}</span>
      <span className="mt-1 block text-sm text-muted">{subtitle}</span>
      <span className="mt-6 flex items-center gap-1.5 text-sm font-bold">
        {to ? (
          <span className="flex items-center gap-1.5 text-brand">Open <ArrowRight size={15} className="transition group-hover:translate-x-0.5" /></span>
        ) : (
          <span className="text-muted">Coming soon</span>
        )}
      </span>
    </>
  )
  const box = 'group flex flex-col rounded-3xl border border-line bg-card p-8 text-left transition'
  const live = `${box} hover:-translate-y-0.5 hover:border-brand hover:shadow-xl`
  if (to?.startsWith('http')) return <a href={to} className={live}>{body}</a>
  return to ? (
    <Link to={to} className={live}>{body}</Link>
  ) : (
    <div className={`${box} opacity-70`}>{body}</div>
  )
}

// Master Home: a plain full-screen page with one card per Patel Infra module.
export default function MasterHome() {
  const resolved = useThemeStore((s) => s.resolved)
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-page px-6 py-12 text-text">
      <img src={resolved === 'dark' ? logoLight : logoDark} alt="Patel" className="anim-fade mb-12 h-8 w-auto" />
      <div className="anim-stagger grid w-full max-w-4xl gap-6 sm:grid-cols-2">
        {sections.map(({ id, ...s }) => <SectionCard key={id} {...s} />)}
      </div>
    </div>
  )
}
