import { Film, Image as ImageIcon, Sparkles } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { formatBytes } from '../../utils/format'
import Modal from '../ui/Modal'

// Asked before every upload, so each file lands in the right project and topic.
const fields = [
  { key: 'project', label: 'Which project is this?', hint: 'e.g. Tower B, NH-48 widening', required: true },
  { key: 'area', label: 'Which area or site?', hint: 'e.g. Ahmedabad site 2, north wing' },
  { key: 'work', label: 'What was being built or done?', hint: 'e.g. slab casting, crane installation' },
  { key: 'topic', label: 'What topic will this be posted about?', hint: 'e.g. Safety week, monthly progress', required: true },
]

// `suggestions` = answers used before, offered as you type.
export default function UploadDialog({ files, suggestions, onCancel, onSubmit }) {
  const [details, setDetails] = useState({ project: '', area: '', work: '', topic: '' })
  const [error, setError] = useState('')
  const images = files.filter((f) => f.type.startsWith('image/')).length
  const videos = files.length - images
  const total = files.reduce((n, f) => n + f.size, 0)
  const previews = useMemo(() => files.slice(0, 6).map((f) => ({ f, url: URL.createObjectURL(f) })), [files])
  useEffect(() => () => previews.forEach((p) => URL.revokeObjectURL(p.url)), [previews])

  const submit = (e) => {
    e.preventDefault()
    const clean = Object.fromEntries(Object.entries(details).map(([k, v]) => [k, v.trim()]))
    if (fields.some((f) => f.required && !clean[f.key])) return setError('Fill in the project and the topic.')
    onSubmit(clean)
  }

  return (
    <Modal title="Tell us about these files" onClose={onCancel}>
      <form onSubmit={submit} className="space-y-5 px-6 py-5">
        <div className="rounded-ui border border-line bg-page p-3">
          <div className="mb-2 flex flex-wrap gap-2">
            {previews.map(({ f, url }) => (
              f.type.startsWith('video/')
                ? <span key={url} className="flex h-14 w-14 items-center justify-center rounded-lg bg-hover text-muted"><Film size={18} /></span>
                : <img key={url} src={url} alt="" className="h-14 w-14 rounded-lg object-cover" />
            ))}
            {files.length > previews.length && (
              <span className="flex h-14 w-14 items-center justify-center rounded-lg bg-hover text-sm font-bold text-muted">
                +{files.length - previews.length}
              </span>
            )}
          </div>
          <p className="flex flex-wrap items-center gap-3 text-xs text-muted">
            <span className="flex items-center gap-1"><ImageIcon size={13} /> {images} images</span>
            <span className="flex items-center gap-1"><Film size={13} /> {videos} videos</span>
            <span>{formatBytes(total)} in total</span>
          </p>
        </div>

        {fields.map(({ key, label, hint, required }) => (
          <label key={key} className="block">
            <span className="mb-1.5 block text-sm font-semibold">
              {label} {required ? <span className="text-brand">*</span> : <span className="text-xs font-normal text-muted">(optional)</span>}
            </span>
            <input
              list={`media-${key}`}
              required={required}
              value={details[key]}
              onChange={(e) => setDetails((d) => ({ ...d, [key]: e.target.value }))}
              placeholder={hint}
              className="w-full rounded-ui border border-line bg-page px-3 py-2.5 text-sm outline-none focus:border-brand"
            />
            <datalist id={`media-${key}`}>
              {suggestions[key].map((s) => <option key={s} value={s} />)}
            </datalist>
          </label>
        ))}

        <p className="text-xs text-muted">
          These answers apply to all {files.length} file{files.length > 1 ? 's' : ''}. Each project becomes its own folder, and AI sorts every file into a category.
        </p>

        {error && <p role="alert" className="rounded-ui bg-danger-bg px-3 py-2 text-sm text-danger">{error}</p>}
        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <button type="button" onClick={onCancel} className="rounded-ui border border-line px-4 py-2.5 text-sm font-bold hover:bg-hover">
            Cancel
          </button>
          <button type="submit" className="flex items-center gap-2 rounded-ui bg-brand px-4 py-2.5 text-sm font-bold text-on-brand hover:bg-brand-hover">
            <Sparkles size={15} /> Upload and categorise
          </button>
        </div>
      </form>
    </Modal>
  )
}
