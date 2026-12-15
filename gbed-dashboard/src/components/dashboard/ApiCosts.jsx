import clsx from 'clsx'
import { ExternalLink } from 'lucide-react'
import { channelById } from '../../config/platforms'
import { apiInfo, xMonthlyCost } from '../../config/socialApis'
import BrandLogo from '../ui/BrandLogo'
import { safeUrl } from '../../utils/safeUrl'

const usd = (n) => (n < 10 ? `$${n.toFixed(2)}` : `$${Math.round(n).toLocaleString('en-US')}`)
const rateText = (n) => `$${n < 0.01 ? n.toFixed(3) : n.toFixed(n < 0.1 ? 3 : 2)}`

// What each platform's API costs, what is free, and what our own use would cost a month.
// rows: the dashboard's per-platform rows (accounts, posts published in the period).
export default function ApiCosts({ rows, days }) {
  const row = (id) => rows.find((r) => r.id === id)
  const x = row('x')
  const xCost = x ? xMonthlyCost({ accounts: x.accounts, posts: Math.round((x.published * 30) / days) }) : null
  const yt = row('youtube')
  const ytUnits = yt ? yt.accounts * apiInfo.youtube.cost.unitsPerAccountDay : 0

  const ours = (id) => {
    if (id === 'x' && xCost) return { value: usd(xCost.total), note: `${xCost.reads.toLocaleString('en-IN')} reads + ${xCost.posts} posts a month` }
    if (id === 'youtube' && yt) return { value: '$0', note: `≈ ${ytUnits} of ${apiInfo.youtube.cost.dailyQuota.toLocaleString('en-IN')} free units a day` }
    return { value: '$0', note: 'well inside the free limits' }
  }

  return (
    <div>
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-ui border border-line bg-page px-4 py-3">
          <p className="text-xs text-muted">Our estimated total</p>
          <p className="text-2xl font-extrabold">{usd(xCost?.total || 0)}<span className="text-sm font-semibold text-muted"> / month</span></p>
        </div>
        <div className="rounded-ui border border-line bg-page px-4 py-3">
          <p className="text-xs text-muted">Free APIs</p>
          <p className="text-2xl font-extrabold">4 <span className="text-sm font-semibold text-muted">of 5</span></p>
          <p className="text-[11px] text-muted">LinkedIn, Instagram, Facebook, YouTube</p>
        </div>
        <div className="rounded-ui border border-line bg-page px-4 py-3">
          <p className="text-xs text-muted">Paid API</p>
          <p className="text-2xl font-extrabold">X</p>
          <p className="text-[11px] text-muted">Prepaid credits, billed in US dollars</p>
        </div>
      </div>

      <ul className="divide-y divide-line">
        {Object.entries(apiInfo).map(([id, a]) => {
          const c = a.cost
          const o = ours(id)
          const paid = c.paid.length > 0
          return (
            <li key={id} className="grid gap-x-6 gap-y-3 py-4 md:grid-cols-[200px_minmax(0,1fr)_150px]">
              <div>
                <p className="flex items-center gap-2 font-semibold"><BrandLogo id={id} size={18} /> {channelById[id].name}</p>
                <span className={clsx('mt-1.5 inline-block rounded-md px-2 py-0.5 text-[11px] font-bold', paid ? 'bg-warn/15 text-warn' : 'bg-good/12 text-good')}>{c.price}</span>
                <a href={safeUrl(c.link)} target="_blank" rel="noopener noreferrer" className="ml-2 inline-flex items-center gap-1 text-[11px] font-semibold text-brand hover:underline">
                  Official page <ExternalLink size={10} />
                </a>
              </div>

              <div className="space-y-1.5 text-xs">
                <p><b>{paid ? 'Free usage: ' : 'What’s free: '}</b><span className="text-muted">{c.free}</span></p>
                <p><b>Limits: </b><span className="text-muted">{c.limits}</span></p>
                <p><b>Need more? </b><span className="text-muted">{c.more}</span></p>
                {paid && (
                  <table className="mt-2 w-full max-w-md text-xs">
                    <thead className="font-mono text-[10px] uppercase tracking-wider text-muted">
                      <tr><th className="py-1 text-left font-normal">Pay per use</th><th className="py-1 text-right font-normal">Price</th></tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {c.paid.map(([what, price, unit]) => (
                        <tr key={what}><td className="py-1.5">{what}</td><td className="py-1.5 text-right font-semibold">{rateText(price)} <span className="font-normal text-muted">{unit}</span></td></tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div className="md:text-right">
                <p className="text-[11px] text-muted">Our cost a month</p>
                <p className={clsx('text-xl font-extrabold', o.value === '$0' && 'text-good')}>{o.value}</p>
                <p className="text-[11px] text-muted">{o.note}</p>
              </div>
            </li>
          )
        })}
      </ul>

      {xCost && (
        <p className="mt-2 rounded-ui bg-hover/60 px-3 py-2 text-[11px] text-muted">
          How the X estimate works: {x.accounts} accounts, about {xCost.posts} posts a month at today’s pace. Each post’s numbers are read once a day
          for 30 days plus each account’s follower count ({xCost.reads.toLocaleString('en-IN')} reads × $0.001 = {usd(xCost.readCost)}), and
          publishing {xCost.withLink} posts with a link and {xCost.posts - xCost.withLink} without ({usd(xCost.publishCost)}). Publishing from
          our own tool is optional; it’s free if the team posts on X directly.
        </p>
      )}
      <p className="mt-2 text-[11px] text-muted">Prices from each platform’s developer pages, checked December 2026. Platforms change prices; check the official page before signing up.</p>
    </div>
  )
}
