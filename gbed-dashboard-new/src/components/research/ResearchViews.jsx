import clsx from 'clsx'
import { ExternalLink } from 'lucide-react'
import { StatusBadge } from '../ui/Chip'
import { safeUrl } from '../../utils/safeUrl'

// Four ways to show the same competitor posts. Each gets `items`.

function SampleTag() {
  return <span className="ml-1.5 rounded bg-hover px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-muted">Sample</span>
}

// Links out to the original post, or to the company's profile for a sample
function OpenLink({ item, short = false }) {
  if (!item.url) return null
  return (
    <a href={safeUrl(item.url)} target="_blank" rel="noopener noreferrer" className="flex shrink-0 items-center gap-1.5 text-xs font-bold text-brand hover:underline">
      <ExternalLink size={13} /> {item.linkLabel ? (short ? 'Profile' : item.linkLabel) : short ? 'Open' : 'Open post'}
    </a>
  )
}

// Gallery of cards
export function CardsView({ items }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
      {items.map((item) => (
        <article key={item.id || item.title} className="flex flex-col overflow-hidden rounded-2xl border border-line bg-card">
          {item.thumb && (
            <a href={safeUrl(item.url)} target="_blank" rel="noopener noreferrer" className="block aspect-video bg-hover">
              <img src={item.thumb} alt="" loading="lazy" className="h-full w-full object-cover" />
            </a>
          )}
          <div className="flex flex-1 flex-col p-5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs text-muted">{item.source} · {item.time}{item.sample && <SampleTag />}</span>
            <StatusBadge status={item.relevance} />
          </div>
          <h3 className="font-bold">{item.title}</h3>
          <p className="mb-4 mt-1.5 text-sm text-muted">{item.summary}</p>
          <div className="mt-auto flex items-center justify-between border-t border-line pt-3">
            <span className="text-xs text-muted">{item.viewsText ? `${item.viewsText} ${item.metric || 'views'}` : `${item.relevance} relevance`}</span>
            <OpenLink item={item} />
          </div>
          </div>
        </article>
      ))}
    </div>
  )
}

// One row per item, easy to scan
export function ListView({ items }) {
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
      {items.map((item) => (
        <li key={item.id || item.title} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5 hover:bg-hover/40">
          <span className="w-16 shrink-0"><StatusBadge status={item.relevance} /></span>
          <div className="min-w-[240px] flex-1">
            <p className="text-sm font-bold">{item.title}</p>
            <p className="truncate text-xs text-muted">{item.summary}</p>
          </div>
          <span className="w-44 shrink-0 text-xs text-muted">{item.source}<br />{item.time}</span>
          <OpenLink item={item} short />
        </li>
      ))}
    </ul>
  )
}

// Spreadsheet-style table
export function TableView({ items }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-card">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead>
            <tr className="border-b border-line text-left font-mono text-[10px] uppercase tracking-wider text-muted">
              <th className="px-5 py-3 font-normal">Title</th>
              <th className="px-3 py-3 font-normal">Summary</th>
              <th className="px-3 py-3 font-normal">Source</th>
              <th className="px-3 py-3 font-normal">When</th>
              <th className="px-3 py-3 font-normal">Relevance</th>
              <th className="px-5 py-3 font-normal" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {items.map((item) => (
              <tr key={item.id || item.title} className="align-top hover:bg-hover/40">
                <td className="w-[28%] px-5 py-3 font-semibold">{item.title}</td>
                <td className="px-3 py-3 text-xs text-muted">{item.summary}</td>
                <td className="whitespace-nowrap px-3 py-3 text-xs">{item.source}</td>
                <td className="whitespace-nowrap px-3 py-3 text-xs text-muted">{item.time}</td>
                <td className="px-3 py-3"><StatusBadge status={item.relevance} /></td>
                <td className="px-5 py-3"><OpenLink item={item} short /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

const columns = [
  { id: 'High', note: 'Act on these first', dot: 'bg-good' },
  { id: 'Medium', note: 'Worth a look', dot: 'bg-info' },
  { id: 'Low', note: 'Background reading', dot: 'bg-muted' },
]

// Board with one column per relevance level
export function BoardView({ items }) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {columns.map((col) => {
        const list = items.filter((i) => i.relevance === col.id)
        return (
          <section key={col.id} className="rounded-2xl border border-line bg-hover/40 p-3">
            <header className="mb-3 flex items-center gap-2 px-1">
              <span className={clsx('h-2.5 w-2.5 rounded-full', col.dot)} />
              <h3 className="text-sm font-bold">{col.id}</h3>
              <span className="rounded-md bg-card px-1.5 text-xs font-bold text-muted">{list.length}</span>
              <span className="ml-auto text-xs text-muted">{col.note}</span>
            </header>
            <div className="space-y-2.5">
              {list.map((item) => (
                <article key={item.id || item.title} className="rounded-ui border border-line bg-card p-3.5">
                  <p className="text-sm font-bold">{item.title}</p>
                  <p className="mt-1 line-clamp-2 text-xs text-muted">{item.summary}</p>
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <span className="truncate text-[11px] text-muted">{item.source} · {item.time}{item.sample && <SampleTag />}</span>
                    <OpenLink item={item} short />
                  </div>
                </article>
              ))}
              {!list.length && <p className="px-1 py-4 text-center text-xs text-muted">Nothing here</p>}
            </div>
          </section>
        )
      })}
    </div>
  )
}
