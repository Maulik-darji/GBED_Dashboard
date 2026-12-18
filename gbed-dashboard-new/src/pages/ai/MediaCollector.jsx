import clsx from 'clsx'
import { Film, Folder, ImagePlus, LoaderCircle, Search, Sparkles, Upload } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import MediaPreview from '../../components/media/MediaPreview'
import UploadDialog from '../../components/media/UploadDialog'
import PageHeader from '../../components/ui/PageHeader'
import SampleNote from '../../components/ui/SampleNote'
import SelectMenu from '../../components/ui/SelectMenu'
import { categories, categoryById, OTHER } from '../../services/categorise'
import { useAuthStore } from '../../store/authStore'
import { companyById, companyOf } from '../../config/companies'
import { useCompanyStore } from '../../store/companyStore'
import { useMediaStore } from '../../store/mediaStore'
import { formatBytes } from '../../utils/format'
import usePageState from '../../hooks/usePageState'

const MAX_BYTES = 500 * 1e6 // 500 MB per file
const isMedia = (f) => f.type.startsWith('image/') || f.type.startsWith('video/')
const unique = (list) => [...new Set(list.filter(Boolean))].sort()

function MediaCard({ item, onOpen }) {
  const cat = categoryById[item.category] || OTHER
  return (
    <button type="button" onClick={onOpen} className="group overflow-hidden rounded-2xl border border-line bg-card text-left transition hover:border-brand">
      <div className="relative aspect-[4/3] bg-hover">
        {item.kind === 'video'
          ? <video src={item.url} muted preload="metadata" className="h-full w-full object-cover" />
          : <img src={item.url} alt={item.name} loading="lazy" className="h-full w-full object-cover" />}
        {item.demo && (
          <span className="absolute left-2 top-2 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] font-bold text-white">DEMO</span>
        )}
        {item.kind === 'video' && (
          <span className="absolute right-2 top-2 flex items-center gap-1 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] font-bold text-white">
            <Film size={11} /> VIDEO
          </span>
        )}
        <span className="absolute bottom-2 left-2 flex items-center gap-1.5 rounded-md bg-black/60 px-2 py-0.5 text-[11px] font-bold text-white">
          <span className="h-2 w-2 rounded-full" style={{ background: cat.color }} />
          {cat.name}
        </span>
      </div>
      <div className="p-3">
        <p className="truncate text-sm font-semibold">{item.name}</p>
        <p className="truncate text-xs text-muted">{item.project} · {item.topic}</p>
      </div>
    </button>
  )
}

function FolderCard({ name, color, count, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={clsx(
        'flex min-w-[150px] items-center gap-3 rounded-ui border bg-card px-3 py-2.5 text-left transition hover:border-brand',
        active ? 'border-brand ring-1 ring-brand' : 'border-line',
      )}
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg" style={{ background: `${color}22`, color }}>
        <Folder size={17} />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-bold">{name}</span>
        <span className="block text-xs text-muted">{count} file{count === 1 ? '' : 's'}</span>
      </span>
    </button>
  )
}

// Media Collector: the company's shared pool of photos and videos, sorted by AI.
export default function MediaCollector() {
  const user = useAuthStore((s) => s.user)
  const canOpen = useAuthStore((s) => s.canOpen)
  const { items: allItems, loaded, working, error, load, upload } = useMediaStore()
  const company = useCompanyStore((st) => st.company)
  // Only this group company's files
  const items = useMemo(() => allItems.filter((i) => companyOf(i) === company), [allItems, company])
  const inputRef = useRef(null)

  const [pending, setPending] = useState(null) // files waiting for the details form
  const [skipped, setSkipped] = useState([])
  const [dragging, setDragging] = useState(false)
  const [groupBy, setGroupBy] = usePageState('media.groupBy', 'category', (v) => v === 'category' || v === 'project')
  const [savedFolder, setFolder] = usePageState('media.folder', 'all', (v) => typeof v === 'string')
  const [kind, setKind] = usePageState('media.kind', 'all', (v) => typeof v === 'string')
  const [query, setQuery] = usePageState('media.search', '', (v) => typeof v === 'string')
  const [open, setOpen] = useState(null)

  useEffect(() => { load() }, [load])

  const pick = (fileList) => {
    const all = [...fileList]
    const ok = all.filter((f) => isMedia(f) && f.size <= MAX_BYTES)
    setSkipped(all.filter((f) => !ok.includes(f)).map((f) => f.name))
    if (ok.length) setPending(ok)
  }

  const suggestions = useMemo(() => ({
    project: unique(items.map((i) => i.project)),
    area: unique(items.map((i) => i.area)),
    work: unique(items.map((i) => i.work)),
    topic: unique(items.map((i) => i.topic)),
  }), [items])

  // Folders: AI categories, or one folder per project
  const folders = useMemo(() => {
    if (groupBy === 'category') {
      return [...categories, OTHER]
        .map((c) => ({ id: c.id, name: c.name, color: c.color, count: items.filter((i) => i.category === c.id).length }))
        .filter((f) => f.count)
    }
    return suggestions.project.map((p) => ({ id: p, name: p, color: '#f58220', count: items.filter((i) => i.project === p).length }))
  }, [groupBy, items, suggestions.project])

  // The open folder, unless it belongs to another company or is empty now
  const folder = folders.some((f) => f.id === savedFolder) ? savedFolder : 'all'

  const shown = items.filter((i) => {
    if (folder !== 'all' && (groupBy === 'category' ? i.category : i.project) !== folder) return false
    if (kind !== 'all' && i.kind !== kind) return false
    if (!query.trim()) return true
    const q = query.toLowerCase()
    return [i.name, i.project, i.area, i.work, i.topic, ...i.tags].some((v) => v?.toLowerCase().includes(q))
  })

  const openItem = items.find((i) => i.id === open)
  const videos = items.filter((i) => i.kind === 'video').length

  const dropProps = {
    onDragOver: (e) => { e.preventDefault(); setDragging(true) },
    onDragLeave: (e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false) },
    onDrop: (e) => { e.preventDefault(); setDragging(false); pick(e.dataTransfer.files) },
  }

  return (
    <>
      <PageHeader
        title="Media"
        strong="collector"
        subtitle={`Drop every ${companyById[company].name} photo and video here. AI sorts them into categories, and each project gets its own folder.`}
        action={
          <button type="button" onClick={() => inputRef.current?.click()} className="flex items-center gap-2 rounded-ui bg-brand px-4 py-2.5 text-sm font-bold text-on-brand hover:bg-brand-hover">
            <Upload size={15} /> Upload media
          </button>
        }
      />
      <input
        ref={inputRef}
        type="file"
        accept="image/*,video/*"
        multiple
        hidden
        onChange={(e) => { pick(e.target.files); e.target.value = '' }}
      />

      <div className="space-y-5 p-4 md:p-6" {...dropProps}>
        <SampleNote>
          Categories are chosen by simple rules from the file name and your answers for now, not by looking at the picture. Files are saved in this browser only until a server is connected.
        </SampleNote>

        {items.some((i) => i.demo) && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-ui border border-line bg-card px-3 py-2 text-sm">
            <span className="text-muted">
              Showing <span className="font-bold text-text">{items.filter((i) => i.demo).length} demo files</span> (demo data is on).
            </span>
            {canOpen('settings') && (
              <Link to="/settings" className="text-xs font-bold text-brand hover:underline">
                Turn demo data off in Settings
              </Link>
            )}
          </div>
        )}

        {/* Drop zone */}
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className={clsx(
            'flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed text-center transition',
            items.length ? 'py-6' : 'py-16',
            dragging ? 'border-brand bg-brand/10' : 'border-muted/40 bg-card hover:border-brand',
          )}
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand/15 text-brand"><ImagePlus size={22} /></span>
          <span className="font-bold">{dragging ? 'Drop to upload' : 'Drag photos and videos here, or click to choose'}</span>
          <span className="text-xs text-muted">Images and videos up to {formatBytes(MAX_BYTES)} each. You’ll be asked which project they belong to.</span>
        </button>

        {error && <p role="alert" className="rounded-ui bg-danger-bg px-3 py-2 text-sm text-danger">{error}</p>}
        {skipped.length > 0 && (
          <p className="rounded-ui bg-danger-bg px-3 py-2 text-sm text-danger">
            Skipped {skipped.length} file{skipped.length > 1 ? 's' : ''} that aren’t images or videos, or are over {formatBytes(MAX_BYTES)}: {skipped.slice(0, 3).join(', ')}{skipped.length > 3 ? '…' : ''}
          </p>
        )}

        {working > 0 && (
          <p className="flex items-center gap-2 rounded-ui border border-brand/40 bg-brand/10 px-3 py-2 text-sm font-semibold">
            <LoaderCircle size={15} className="animate-spin text-brand" />
            <Sparkles size={14} className="text-brand" /> Categorising {working} file{working > 1 ? 's' : ''}…
          </p>
        )}

        {loaded && items.length > 0 && (
          <>
            {/* Summary */}
            <div className="flex flex-wrap gap-2.5">
              {[
                ['Files', items.length],
                ['Images', items.length - videos],
                ['Videos', videos],
                ['Projects', suggestions.project.length],
                ['Categories', new Set(items.map((i) => i.category)).size],
              ].map(([label, value]) => (
                <div key={label} className="min-w-[100px] rounded-ui border border-line bg-card px-4 py-2">
                  <p className="text-xl font-extrabold">{value}</p>
                  <p className="text-xs text-muted">{label}</p>
                </div>
              ))}
            </div>

            {/* Folders */}
            <section>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex rounded-ui border border-line bg-card p-1">
                  {[['category', 'AI categories'], ['project', 'Projects']].map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => { setGroupBy(id); setFolder('all') }}
                      className={clsx('rounded-lg px-3 py-1.5 text-sm font-semibold', groupBy === id ? 'bg-hover text-text' : 'text-muted hover:text-text')}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {folder !== 'all' && (
                  <button type="button" onClick={() => setFolder('all')} className="text-xs font-bold text-brand hover:underline">Show everything</button>
                )}
              </div>
              <div className="flex flex-wrap gap-2.5">
                {folders.map((f) => (
                  <FolderCard key={f.id} {...f} active={folder === f.id} onClick={() => setFolder(folder === f.id ? 'all' : f.id)} />
                ))}
              </div>
            </section>

            {/* Search + type */}
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="relative min-w-[220px] flex-1">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search name, project, topic or tag"
                  className="w-full rounded-ui border border-line bg-card py-2.5 pl-9 pr-3 text-sm outline-none focus:border-brand"
                />
              </label>
              <SelectMenu
                value={kind}
                options={[{ value: 'all', label: 'Images and videos' }, { value: 'image', label: 'Images only' }, { value: 'video', label: 'Videos only' }]}
                onChange={setKind}
                ariaLabel="Show"
                className="w-48 bg-card"
              />
            </div>

            {/* Grid */}
            {shown.length ? (
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                {shown.map((i) => <MediaCard key={i.id} item={i} onOpen={() => setOpen(i.id)} />)}
              </div>
            ) : (
              <p className="py-10 text-center text-sm text-muted">Nothing matches. Try another folder or search.</p>
            )}
          </>
        )}
      </div>

      {pending && (
        <UploadDialog
          files={pending}
          suggestions={suggestions}
          onCancel={() => setPending(null)}
          onSubmit={(details) => {
            upload(pending, details, user, company)
            setPending(null)
          }}
        />
      )}
      {openItem && <MediaPreview item={openItem} onClose={() => setOpen(null)} />}
    </>
  )
}
