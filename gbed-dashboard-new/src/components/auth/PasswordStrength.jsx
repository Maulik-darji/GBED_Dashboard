import clsx from 'clsx'
import { Check, X } from 'lucide-react'
import { passwordRules, passwordStrength } from '../../utils/passwordRules'

const LEVELS = {
  weak: { label: 'Weak', bars: 1, bar: 'bg-danger', text: 'text-danger' },
  medium: { label: 'Medium', bars: 2, bar: 'bg-warn', text: 'text-warn' },
  strong: { label: 'Strong', bars: 3, bar: 'bg-good', text: 'text-good' },
}

// Live strength meter and rule checklist under a new password. The same rules
// are checked again on the server (utils/passwordRules.js is shared).
// `who` = { email, name }, so the password cannot contain them.
export default function PasswordStrength({ password, who, id }) {
  const rules = passwordRules(password, who)
  const level = LEVELS[passwordStrength(password, who)]
  const allRules = rules.every((r) => r.ok)

  return (
    <div id={id} className="rounded-ui border border-line bg-page px-3.5 py-3">
      <div className="flex items-center gap-3">
        <div className="flex flex-1 gap-1.5" aria-hidden="true">
          {[1, 2, 3].map((n) => (
            <span key={n} className={clsx('h-1.5 flex-1 rounded-full transition-colors duration-300', level && n <= level.bars ? level.bar : 'bg-line')} />
          ))}
        </div>
        <span aria-live="polite" className={clsx('shrink-0 text-xs font-bold', level ? level.text : 'text-muted')}>
          {level ? `${level.label} password` : 'Password strength'}
        </span>
      </div>

      <ul aria-label="Password rules" className="mt-2.5 grid gap-x-4 gap-y-1 sm:grid-cols-2">
        {rules.map((r) => (
          <li key={r.id} className={clsx('flex items-center gap-1.5 text-xs transition-colors', r.ok ? 'text-good' : 'text-muted')}>
            {r.ok ? <Check size={13} className="shrink-0" aria-hidden="true" /> : <X size={13} className="shrink-0 opacity-60" aria-hidden="true" />}
            <span>{r.label}</span>
            <span className="sr-only">{r.ok ? '(done)' : '(not yet)'}</span>
          </li>
        ))}
      </ul>

      {allRules && level?.label === 'Weak' && (
        <p className="mt-2 text-xs text-danger">Easy to guess: avoid repeated letters and sequences like 1234.</p>
      )}
      {allRules && level?.label === 'Medium' && (
        <p className="mt-2 text-xs text-muted">Good enough to use. Make it longer (12+ characters) for a strong password.</p>
      )}
    </div>
  )
}
