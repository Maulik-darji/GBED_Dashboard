import { X } from 'lucide-react'
import { channelById } from '../../config/platforms'

const names = (ids) => new Intl.ListFormat('en', { type: 'conjunction' }).format(ids.map((id) => channelById[id].name))

// Shown instead of sending when the message names a platform that is not selected.
//   named     the platforms in the message; picked: the selected ones
//   onChoose  (platforms) => …: sends the message for these
export default function PlatformHint({ named, picked, onChoose, onClose }) {
  const missing = named.filter((id) => !picked.includes(id))
  const others = picked.some((id) => !named.includes(id)) // selected, but not in the message
  const quiet = 'rounded-full border border-line bg-card px-3.5 py-1.5 text-xs font-bold hover:bg-hover'
  return (
    <div role="group" aria-label="Platform suggestion" className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-brand/40 bg-card px-4 py-3">
      <div role="status" className="min-w-0 flex-1 basis-56">
        <p className="text-sm font-bold">You mentioned {names(missing)}, but {missing.length > 1 ? 'they are' : 'it is'} not selected.</p>
        <p className="text-xs text-muted">{picked.length ? `Selected now: ${names(picked)}.` : 'No platform is selected.'}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => onChoose(named)} className="rounded-full bg-brand px-3.5 py-1.5 text-xs font-bold text-on-brand hover:bg-brand-hover">{others ? `Only ${names(named)}` : `Add ${names(missing)}`}</button>
        {others && <button type="button" onClick={() => onChoose([...picked, ...missing])} className={quiet}>Add {names(missing)}</button>}
        {picked.length > 0 && <button type="button" onClick={() => onChoose(picked)} className={quiet}>Keep my selection</button>}
        <button type="button" onClick={onClose} aria-label="Close" title="Close" className="rounded-lg p-1.5 text-muted hover:bg-hover hover:text-text"><X size={15} /></button>
      </div>
    </div>
  )
}
