import clsx from 'clsx'
import { ChevronsUpDown } from 'lucide-react'
import { companyById, menuCompanies } from '../../config/companies'
import { useCompanyStore } from '../../store/companyStore'
import useMenuPlace from '../ui/useMenuPlace'
import usePopover from '../ui/usePopover'
import CodeBadge from './CodeBadge'
import { menuRow, menuShell, triggerBox } from './selectorStyles'

// Second box in the sidebar: which Patel group company to look at.
// Shows the company code (PIL, PSPL…) and its full name.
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
        className={triggerBox(open, collapsed)}
      >
        <CodeBadge code={current.short} />
        {!collapsed && (
          <>
            <span className="min-w-0 flex-1 truncate text-sm font-semibold">{current.name}</span>
            <ChevronsUpDown size={15} className="shrink-0 text-muted" />
          </>
        )}
      </button>

      {open && (
        <ul role="listbox" aria-label="Company" style={place} className={clsx(menuShell, 'w-80')}>
          {menuCompanies.map((c) => (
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
