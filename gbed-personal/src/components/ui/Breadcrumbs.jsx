import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'

// "Dashboard › Posts › Published". trail: [[label, link or null], ...]
export default function Breadcrumbs({ trail }) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
      {trail.map(([label, to], i) => (
        <span key={label} className="flex items-center gap-1.5">
          {i > 0 && <ChevronRight size={12} />}
          {to ? <Link to={to} className="font-semibold hover:text-brand hover:underline">{label}</Link> : <span className="font-semibold text-text">{label}</span>}
        </span>
      ))}
    </nav>
  )
}
