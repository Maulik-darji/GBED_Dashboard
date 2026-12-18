import clsx from 'clsx'

// Code badge, e.g. "PIL" or "PSPL". Widens for longer codes such as "PATCON".
export default function CodeBadge({ code, selected = false }) {
  return (
    <span className={clsx(
      'flex h-8 min-w-11 shrink-0 items-center justify-center rounded-lg px-2 font-mono text-[11px] font-bold tracking-wide text-text',
      selected ? 'bg-card/70' : 'bg-hover',
    )}>
      {code}
    </span>
  )
}
