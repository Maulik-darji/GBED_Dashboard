import { Eye, EyeOff } from 'lucide-react'
import { useId, useState } from 'react'

// A password box with a show/hide eye button and a "Caps Lock is on" warning.
// Takes the same props as <input>; `className` is the input's own style.
export default function PasswordInput({ className = '', onKeyDown, onKeyUp, onBlur, ...props }) {
  const [shown, setShown] = useState(false)
  const [caps, setCaps] = useState(false)
  const capsId = useId()
  const checkCaps = (e) => setCaps(Boolean(e.getModifierState?.('CapsLock')))

  return (
    <>
      <span className="relative block">
        <input
          {...props}
          type={shown ? 'text' : 'password'}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          aria-describedby={[props['aria-describedby'], caps && capsId].filter(Boolean).join(' ') || undefined}
          onKeyDown={(e) => { checkCaps(e); onKeyDown?.(e) }}
          onKeyUp={(e) => { checkCaps(e); onKeyUp?.(e) }}
          onBlur={(e) => { setCaps(false); onBlur?.(e) }}
          className={`${className} pr-12`}
        />
        <button
          type="button"
          onClick={() => setShown((s) => !s)}
          disabled={props.disabled}
          aria-label={shown ? 'Hide password' : 'Show password'}
          aria-pressed={shown}
          title={shown ? 'Hide password' : 'Show password'}
          className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-ui text-muted transition hover:text-text focus-visible:text-text focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-text disabled:opacity-40"
        >
          {shown ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </span>
      {caps && (
        <span id={capsId} role="status" className="mt-1 block text-xs font-semibold text-warn">Caps Lock is on</span>
      )}
    </>
  )
}
