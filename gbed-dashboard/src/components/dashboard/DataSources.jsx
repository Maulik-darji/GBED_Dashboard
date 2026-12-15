import { Check, Clock, ExternalLink, History, KeyRound, Link2, X } from 'lucide-react'
import { channels } from '../../config/platforms'
import { apiInfo, notFromAnyApi } from '../../config/socialApis'
import BrandLogo from '../ui/BrandLogo'
import Modal from '../ui/Modal'
import { safeUrl } from '../../utils/safeUrl'

// How each number on the dashboard will be collected once the API keys are connected
export default function DataSources({ onClose }) {
  return (
    <Modal title="Where these numbers come from" onClose={onClose} wide>
      <div className="space-y-5 p-6">
        <p className="text-sm text-muted">
          Each platform has an official API. A company admin connects each account once, then our system collects the
          numbers every day and saves them, so we keep history even where a platform only keeps a few months.
          The dashboard shows only what these APIs give; nothing is estimated.
        </p>

        <div className="grid gap-4 md:grid-cols-2">
          {channels.map((c) => {
            const a = apiInfo[c.id]
            return (
              <section key={c.id} className="rounded-2xl border border-line bg-page p-4">
                <div className="flex items-center gap-2.5">
                  <BrandLogo id={c.id} size={22} />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{c.name}</p>
                    <p className="truncate text-xs text-muted">{a.api}</p>
                  </div>
                  <a href={safeUrl(a.docs)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs font-semibold text-brand hover:underline">
                    Docs <ExternalLink size={11} />
                  </a>
                </div>

                <dl className="mt-3 space-y-1.5 text-xs">
                  {[[Link2, 'Connect', a.connect], [KeyRound, 'Access', a.access], [Clock, 'Delay', a.delay], [History, 'History', a.history]].map(([Icon, k, v]) => (
                    <div key={k} className="flex gap-2">
                      <dt className="flex w-20 shrink-0 items-center gap-1.5 text-muted"><Icon size={12} /> {k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>

                <p className="mt-3 font-mono text-[10px] uppercase tracking-wider text-muted">What we get</p>
                <ul className="mt-1.5 flex flex-wrap gap-1.5">
                  {a.account.map((m) => (
                    <li key={m} className="flex items-center gap-1 rounded-md bg-good/10 px-2 py-0.5 text-[11px] font-medium text-good"><Check size={11} /> {m}</li>
                  ))}
                </ul>
                <p className="mt-2 text-[11px] text-muted">
                  Per post: {Object.values(a.labels).join(', ')}.
                </p>

                <p className="mt-3 font-mono text-[10px] uppercase tracking-wider text-muted">Cost · {a.cost.price}</p>
                <p className="mt-1 text-[11px] text-muted">{a.cost.free} {a.cost.limits}</p>
                {a.cost.paid.length > 0 && (
                  <ul className="mt-1.5 space-y-0.5 text-[11px]">
                    {a.cost.paid.map(([what, price, unit]) => <li key={what} className="flex justify-between gap-2"><span>{what}</span><b>${price} {unit}</b></li>)}
                  </ul>
                )}

                <p className="mt-3 font-mono text-[10px] uppercase tracking-wider text-muted">Not available</p>
                <ul className="mt-1.5 space-y-1">
                  {a.missing.map((m) => (
                    <li key={m} className="flex items-start gap-1.5 text-[11px] text-muted"><X size={12} className="mt-px shrink-0" /> {m}</li>
                  ))}
                </ul>
              </section>
            )
          })}

          <section className="rounded-2xl border border-dashed border-line p-4">
            <p className="font-bold">No API gives us these</p>
            <ul className="mt-3 space-y-2.5">
              {notFromAnyApi.map((m) => (
                <li key={m} className="flex items-start gap-2 text-xs text-muted"><X size={13} className="mt-px shrink-0" /> {m}</li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-muted">
              Checked against each platform’s developer documentation in December 2026. Platforms change their APIs
              (Instagram and Facebook replaced “impressions” with “views” in 2025), so this list is reviewed when we connect.
            </p>
          </section>
        </div>
      </div>
    </Modal>
  )
}
