import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { categories, categoryById, OTHER } from '../../services/categorise'
import { useMediaStore } from '../../store/mediaStore'
import Modal from '../ui/Modal'
import { formatBytes } from '../../utils/format'

// Large view of one file, with its details. The category can be corrected here.
export default function MediaPreview({ item, onClose }) {
  const { update, remove } = useMediaStore()
  const [confirm, setConfirm] = useState(false)
  const cat = categoryById[item.category] || OTHER

  const rows = [
    ['Project', item.project],
    ['Area', item.area],
    ['What was built', item.work],
    ['Topic', item.topic],
    ['Uploaded by', item.uploadedBy],
    ['Uploaded', new Date(item.uploadedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })],
    ['File', `${formatBytes(item.bytes)}${item.size ? ` · ${item.size.width}×${item.size.height}` : ''}`],
  ]

  return (
    <Modal title={item.name} onClose={onClose} wide>
      <div className="grid gap-0 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex items-center justify-center bg-black/90 md:rounded-bl-2xl">
          {item.kind === 'video'
            ? <video src={item.url} controls className="max-h-[70vh] w-full" />
            : <img src={item.url} alt={item.name} className="max-h-[70vh] w-full object-contain" />}
        </div>

        <div className="space-y-5 p-6">
          <label className="block">
            <span className="mb-1.5 flex items-center justify-between text-xs font-semibold text-muted">
              AI category
              <span>{Math.round(item.confidence * 100)}% sure</span>
            </span>
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: cat.color }} />
              <select
                value={item.category}
                onChange={(e) => update(item.id, { category: e.target.value, confidence: 1 })}
                className="w-full rounded-ui border border-line bg-page px-3 py-2 text-sm"
              >
                {[...categories, OTHER].map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <span className="mt-1 block text-[11px] text-muted">Wrong? Pick the right one and it’s saved.</span>
          </label>

          <div className="flex flex-wrap gap-1.5">
            {item.tags.map((t) => (
              <span key={t} className="rounded-md bg-hover px-2 py-0.5 text-xs">#{t}</span>
            ))}
          </div>

          <dl className="divide-y divide-line text-sm">
            {rows.filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-2">
                <dt className="text-muted">{k}</dt>
                <dd className="text-right font-semibold">{v}</dd>
              </div>
            ))}
          </dl>

          {confirm ? (
            <div className="rounded-ui border border-danger/40 bg-danger-bg p-3 text-sm">
              <p className="font-semibold text-danger">Delete this file? This can’t be undone.</p>
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={() => { remove(item.id); onClose() }} className="rounded-lg bg-danger px-3 py-1.5 text-xs font-bold text-white">
                  Delete
                </button>
                <button type="button" onClick={() => setConfirm(false)} className="rounded-lg border border-line px-3 py-1.5 text-xs font-bold">
                  Keep it
                </button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirm(true)} className="flex items-center gap-2 text-sm font-semibold text-danger hover:underline">
              <Trash2 size={15} /> Delete file
            </button>
          )}
        </div>
      </div>
    </Modal>
  )
}
