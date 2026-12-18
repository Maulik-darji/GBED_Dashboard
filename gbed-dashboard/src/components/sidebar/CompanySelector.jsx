import clsx from 'clsx'
import { Building2, Check, ChevronsUpDown } from 'lucide-react'
import { groupCompanies } from '../../config/companies'
import { useCompanyStore } from '../../store/companyStore'
import usePopover from '../ui/usePopover'

// Second box in the sidebar: which Patel group company to look at.
export default function CompanySelector({ collapsed }) {
  const { company, setCompany } = useCompanyStore()
  const { open, setOpen, toggle, ref } = usePopover()
  const current = groupCompanies.find((c) => c.id === company)

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Company: ${current.name}`}
        title={collapsed ? current.name : undefined}
        className={clsx(
          'flex w-full items-center gap-2.5 rounded-ui border border-line text-left transition hover:bg-hover',
          collapsed ? 'justify-center p-1.5' : 'px-2 py-2',
        )}
      >
        <span className="flex h-7 min-w-9 items-center justify-center rounded-md bg-brand/15 px-1.5 font-mono text-[11px] font-semibold text-brand">
          {current.short}
        </span>
        {!collapsed && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block font-mono text-[9px] uppercase tracking-wider text-muted">Company</span>
              <span className="block truncate text-sm font-semibold leading-tight">{current.name}</span>
            </span>
            <ChevronsUpDown size={15} className="shrink-0 text-muted" />
          </>
        )}
      </button>

      {open && (
        <ul
          role="listbox"
          className={clsx(
            'anim-pop absolute z-30 mt-1.5 max-h-[60vh] w-64 overflow-y-auto rounded-ui border border-line bg-card p-1 shadow-xl',
            collapsed ? 'left-full top-0 ml-2 mt-0' : 'left-0',
          )}
        >
          <li className="flex items-center gap-1.5 px-2.5 pb-1 pt-1.5 font-mono text-[10px] uppercase tracking-wider text-muted">
            <Building2 size={11} /> Patel Infra group
          </li>
          {groupCompanies.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                role="option"
                aria-selected={c.id === company}
                onClick={() => { setCompany(c.id); setOpen(false) }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition hover:bg-hover"
              >
                <span className="flex h-6 min-w-8 items-center justify-center rounded-md bg-brand/15 px-1 font-mono text-[10px] font-semibold text-brand">
                  {c.short}
                </span>
                <span className="flex-1">
                  {c.name}
                  {c.parent && <span className="ml-1.5 text-[11px] text-muted">Parent</span>}
                </span>
                {c.id === company && <Check size={15} className="text-brand" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
