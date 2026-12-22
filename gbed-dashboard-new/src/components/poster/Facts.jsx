import { factBlocks } from '../../services/factsText'

const Line = ({ parts }) => parts.map((p, i) => (p.href
  ? <a key={i} href={p.href} target="_blank" rel="noopener noreferrer" className="break-all text-brand underline">{p.text}</a>
  : <span key={i} className={p.bold ? 'font-semibold text-text' : undefined}>{p.text}</span>))

// What the web search found, to check the post against
export default function Facts({ facts }) {
  return (
    <details className="rounded-ui border border-line bg-card p-3 text-xs">
      <summary className="cursor-pointer font-bold">Facts found online, with sources</summary>
      <div className="mt-3 max-h-72 space-y-2 overflow-y-auto break-words leading-relaxed text-muted">
        {factBlocks(facts).map(({ type, parts }, i) => (type === 'item'
          ? <div key={i} className="flex gap-2"><span aria-hidden="true" className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-brand" /><p className="min-w-0"><Line parts={parts} /></p></div>
          : <p key={i} className={type === 'title' ? 'text-sm font-bold text-text' : undefined}><Line parts={parts} /></p>))}
      </div>
    </details>
  )
}
