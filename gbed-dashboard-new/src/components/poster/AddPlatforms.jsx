import { Loader2 } from 'lucide-react'
import { channelById } from '../../config/platforms'
import GenerateIcon from './GenerateIcon'

const names = (ids) => new Intl.ListFormat('en', { type: 'conjunction' }).format(ids.map((id) => channelById[id].name))

// Shown when someone picks a platform the post was not written for: nothing is
// written for it until they say so.
//   onSame   use the text there is, as it is; missing when that makes no sense
export default function AddPlatforms({ ids, made, busy, error, onGenerate, onSame, onCancel }) {
  const quiet = 'rounded-full border border-line bg-card px-3.5 py-1.5 text-xs font-bold hover:bg-hover'
  return (
    <div role="group" aria-label="Add platforms" className="mb-2 rounded-2xl border border-brand/40 bg-card px-4 py-3">
      {busy ? (
        <p role="status" className="flex items-center gap-2 text-sm font-semibold"><Loader2 size={15} className="animate-spin text-brand" aria-hidden="true" /> Writing the post for {names(ids)}…</p>
      ) : (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="min-w-0 flex-1 basis-56">
            <p role="status" className="text-sm font-bold">Generate this post for {names(ids)} too?</p>
            {made.length > 0 && <p className="text-xs text-muted">It was written for {names(made)}. For a new post, just type your message.</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onGenerate} className="flex items-center gap-1.5 rounded-full bg-brand px-3.5 py-1.5 text-xs font-bold text-on-brand hover:bg-brand-hover"><GenerateIcon /> Generate</button>
            {onSame && <button type="button" onClick={onSame} className={quiet}>Use the same text</button>}
            <button type="button" onClick={onCancel} className={quiet}>Not now</button>
          </div>
        </div>
      )}
      {error && !busy && <p role="alert" className="mt-2 text-xs font-semibold text-danger">{error}</p>}
    </div>
  )
}
