import clsx from 'clsx'
import { Link } from 'react-router-dom'

// The rounded panel used everywhere on the dashboard.
export function Card({ className, children, id }) {
  return (
    <section id={id} className={clsx('rounded-2xl border border-line bg-card p-5', className)}>
      {children}
    </section>
  )
}

// Title row inside a card: title on the left, small note or link on the right.
export function CardHeader({ title, note, link }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h3 className="font-bold">{title}</h3>
      {link ? (
        <Link to={link.to} className="text-xs font-bold text-brand hover:underline">
          {link.label} →
        </Link>
      ) : (
        note && <span className="text-xs text-muted">{note}</span>
      )}
    </div>
  )
}
