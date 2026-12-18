import clsx from 'clsx'
import { ArrowLeft } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'

// Goes back to the page you came from. If this page was opened directly
// (a fresh tab or a bookmark), it goes to `fallback` instead.
export default function BackButton({ fallback = '/', label, className }) {
  const navigate = useNavigate()
  const location = useLocation()
  const goBack = () => (location.key !== 'default' ? navigate(-1) : navigate(fallback))
  return (
    <button
      type="button"
      onClick={goBack}
      aria-label={label || 'Go back'}
      title={label || 'Go back'}
      className={clsx(
        'flex shrink-0 items-center gap-1.5 rounded-ui border border-line text-muted transition hover:border-brand hover:text-text',
        label ? 'h-9 px-3 text-sm font-semibold' : 'size-9 justify-center',
        className,
      )}
    >
      <ArrowLeft size={17} />
      {label}
    </button>
  )
}
