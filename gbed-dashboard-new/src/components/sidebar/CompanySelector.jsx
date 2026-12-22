import clsx from 'clsx'
import { Check, ChevronsUpDown } from 'lucide-react'
import logo from '../../assets/patel-logo-dark.png'
import { companyById, menuCompanies } from '../../config/companies'
import { useCompanyStore } from '../../store/companyStore'
import useMenuPlace from '../ui/useMenuPlace'
import usePopover from '../ui/usePopover'
import CodeBadge from './CodeBadge'
import { menuRow, menuShell, triggerBox } from './selectorStyles'

// Second box in the sidebar: which Patel group company to look at.
// Shows the company code (PIL, PSPL…) and its full name. The parent, Patel Group,
// comes first and looks different: the Patel logo on light orange.
const parent = menuCompanies.find((c) => c.parent)
const companies = menuCompanies.filter((c) => !c.parent)

export default function CompanySelector({ collapsed }) {
  const { company, setCompany } = useCompanyStore()
  const { open, setOpen, toggle, ref } = usePopover()
  const place = useMenuPlace(open, ref, collapsed ? 'always' : 'never')
  const current = companyById[company]

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Company: ${current.name}`}
        title={collapsed ? current.name : undefined}
        className={triggerBox(open, collapsed, current.parent)}
      >
        {current.parent
          ? <span className="flex h-8 w-11 shrink-0 items-center justify-center rounded-lg border border-brand/25 bg-card"><img src={logo} alt="" className="w-9" /></span>
          : <CodeBadge code={current.short} />}
        {!collapsed && (
          <>
            <span className="min-w-0 flex-1 truncate text-sm font-semibold">{current.name}</span>
            <ChevronsUpDown size={15} className="shrink-0 text-muted" />
          </>
        )}
      </button>

      {open && (
        <ul role="listbox" aria-label="Company" style={place} className={clsx(menuShell, 'w-80')}>
          <li>
            <button
              type="button"
              role="option"
              aria-selected={current.parent === true}
              onClick={() => { setCompany(parent.id); setOpen(false) }}
              className="flex w-full items-center gap-4 rounded-xl border border-brand/40 bg-brand/10 px-4 py-3.5 text-left transition hover:bg-brand/20"
            >
              <img src={logo} alt="" className="w-[76px] shrink-0" />
              <span aria-hidden="true" className="h-8 w-px shrink-0 bg-brand/40" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-bold leading-5">{parent.name}</span>
                <span className="block text-xs font-semibold text-[#9a4504]">Parent company</span>
              </span>
              {current.parent && <Check size={17} className="shrink-0 text-brand" aria-hidden="true" />}
            </button>
          </li>
          <li role="presentation" className="px-2.5 pb-1 pt-3 font-mono text-[10px] uppercase tracking-wider text-muted">Group companies</li>
          {companies.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                role="option"
                aria-selected={c.id === company}
                title={c.name}
                onClick={() => { setCompany(c.id); setOpen(false) }}
                className={menuRow(c.id === company)}
              >
                <CodeBadge code={c.short} selected={c.id === company} />
                <span className="min-w-0 flex-1 truncate">{c.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
