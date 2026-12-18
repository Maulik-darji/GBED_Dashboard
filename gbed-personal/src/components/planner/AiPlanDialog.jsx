import clsx from 'clsx'
import { ArrowLeft, Download, FileUp, LoaderCircle, Sparkles, Trash2 } from 'lucide-react'
import BrandLogo from '../ui/BrandLogo'
import { useRef, useState } from 'react'
import { companyById } from '../../config/companies'
import { useCompanyStore } from '../../store/companyStore'
import { channels } from '../../config/platforms'
import { themeById, themes } from '../../data/planner'
import { generatePlan, readSchedule, slotsFromPattern, TEMPLATE_CSV } from '../../services/planGenerator'
import { addDays, fromISODate, todayISO } from '../../utils/date'
import { DatePicker, TimePicker } from '../ui/DateTimePicker'
import Modal from '../ui/Modal'

const weekdayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const field = 'w-full rounded-ui border border-line bg-page px-3 py-2 text-sm outline-none focus:border-brand'

const niceDate = (iso) => fromISODate(iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })

function downloadTemplate() {
  const url = URL.createObjectURL(new Blob([TEMPLATE_CSV], { type: 'text/csv' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: 'posting-schedule-template.csv' })
  a.click()
  URL.revokeObjectURL(url)
}

// Step 1a: upload a file or paste cells
function UploadSource({ onSlots }) {
  const inputRef = useRef(null)
  const [text, setText] = useState('')
  const [fileName, setFileName] = useState('')
  const [error, setError] = useState('')

  const readFile = async (file) => {
    if (!file) return
    if (/\.xlsx?$/i.test(file.name)) {
      setError('Excel files can’t be read yet. In Excel choose File → Save As → CSV, or copy the cells and paste them below.')
      return
    }
    setError('')
    setFileName(file.name)
    setText(await file.text())
  }

  const submit = () => {
    const { slots, problems } = readSchedule(text)
    if (!slots.length) return setError(problems[0] || 'No dates found. Check the file matches the template.')
    onSlots(slots, problems)
  }

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); readFile(e.dataTransfer.files[0]) }}
        className="flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-muted/40 bg-page px-4 py-6 text-center"
      >
        <FileUp size={22} className="text-brand" />
        <p className="text-sm font-bold">{fileName || 'Drop your schedule file here'}</p>
        <p className="text-xs text-muted">A CSV with columns: date, theme, and optionally channels, time, topic.</p>
        <div className="mt-1 flex gap-2">
          <button type="button" onClick={() => inputRef.current?.click()} className="rounded-ui border border-line bg-card px-3 py-1.5 text-xs font-bold hover:bg-hover">
            Choose file
          </button>
          <button type="button" onClick={downloadTemplate} className="flex items-center gap-1.5 rounded-ui px-3 py-1.5 text-xs font-bold text-brand hover:underline">
            <Download size={13} /> Download template
          </button>
        </div>
        <input ref={inputRef} type="file" accept=".csv,.txt,.tsv,.xlsx,.xls" hidden onChange={(e) => { readFile(e.target.files[0]); e.target.value = '' }} />
      </div>

      <label className="block">
        <span className="mb-1.5 block text-xs font-semibold text-muted">…or paste cells from Excel / Google Sheets</span>
        <textarea
          rows={5}
          value={text}
          onChange={(e) => { setText(e.target.value); setError('') }}
          placeholder={'date, theme, channels, time, topic\n2027-01-05, Project progress, instagram;linkedin, , Tower B slab'}
          className={`${field} font-mono text-xs`}
        />
      </label>

      {error && <p className="rounded-ui bg-danger-bg px-3 py-2 text-sm text-danger">{error}</p>}

      <div className="flex justify-end">
        <button type="button" disabled={!text.trim()} onClick={submit} className="flex items-center gap-2 rounded-ui bg-brand px-4 py-2.5 text-sm font-bold text-on-brand hover:bg-brand-hover disabled:opacity-40">
          <Sparkles size={15} /> Create plan
        </button>
      </div>
    </div>
  )
}

// Step 1b: pick dates, days and themes
function PatternSource({ onSlots }) {
  const [start, setStart] = useState(todayISO())
  const [end, setEnd] = useState(addDays(todayISO(), 27))
  const [weekdays, setWeekdays] = useState([1, 3, 5])
  const [themeIds, setThemeIds] = useState(themes.map((t) => t.id))
  const [perDay, setPerDay] = useState(1)
  const [channelIds, setChannelIds] = useState([]) // empty = AI picks per theme

  const toggle = (list, setList, v) => setList(list.includes(v) ? list.filter((x) => x !== v) : [...list, v])
  const slots = start <= end ? slotsFromPattern({
    start, end, weekdays, themeIds, perDay,
    channelIds: channels.filter((c) => channelIds.includes(c.id)).map((c) => c.id), // keep the usual order
  }) : []
  const pill = (on) => clsx('rounded-ui border px-2.5 py-1.5 text-xs font-semibold transition', on ? 'border-brand bg-brand/10' : 'border-line text-muted hover:text-text')

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <DatePicker label="From" value={start} onChange={(d) => { setStart(d); if (d > end) setEnd(d) }} />
        <DatePicker label="To" value={end} min={start} onChange={setEnd} />
        <label>
          <span className="mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-wider text-muted">Posts per day</span>
          <select value={perDay} onChange={(e) => setPerDay(+e.target.value)} className={field}>
            {[1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
      </div>

      <div>
        <span className="mb-1.5 block text-xs font-semibold text-muted">Post on</span>
        <div className="flex flex-wrap gap-1.5">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <button key={d} type="button" onClick={() => toggle(weekdays, setWeekdays, d)} className={pill(weekdays.includes(d))}>{weekdayNames[d]}</button>
          ))}
        </div>
      </div>

      <div>
        <span className="mb-1.5 block text-xs font-semibold text-muted">Post to</span>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" aria-pressed={!channelIds.length} onClick={() => setChannelIds([])} className={clsx(pill(!channelIds.length), 'flex items-center gap-1.5')}>
            <Sparkles size={13} /> AI picks
          </button>
          {channels.map((c) => (
            <button key={c.id} type="button" aria-pressed={channelIds.includes(c.id)} onClick={() => toggle(channelIds, setChannelIds, c.id)} className={clsx(pill(channelIds.includes(c.id)), 'flex items-center gap-1.5')}>
              <BrandLogo id={c.id} size={14} title={c.name} /> {c.name}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-muted">
          {channelIds.length ? 'Every post goes to the channels you picked.' : 'AI chooses the channels that suit each theme.'}
        </p>
      </div>

      <div>
        <span className="mb-1.5 block text-xs font-semibold text-muted">Rotate these themes</span>
        <div className="flex flex-wrap gap-1.5">
          {themes.map((t) => (
            <button key={t.id} type="button" onClick={() => toggle(themeIds, setThemeIds, t.id)} className={clsx(pill(themeIds.includes(t.id)), 'flex items-center gap-1.5')}>
              <span className="h-2 w-2 rounded-full" style={{ background: t.color }} /> {t.name}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-line pt-4">
        <span className="text-sm text-muted"><span className="font-bold text-text">{slots.length}</span> posts will be planned</span>
        <button
          type="button"
          disabled={!slots.length || !themeIds.length}
          onClick={() => onSlots(slots, [])}
          className="flex items-center gap-2 rounded-ui bg-brand px-4 py-2.5 text-sm font-bold text-on-brand hover:bg-brand-hover disabled:opacity-40"
        >
          <Sparkles size={15} /> Create plan
        </button>
      </div>
    </div>
  )
}

// Step 2: check and edit the AI's plan
function Preview({ posts, setPosts, problems, onBack, onAdd }) {
  const edit = (i, changes) => setPosts(posts.map((p, j) => (j === i ? { ...p, ...changes } : p)))
  const toggleChannel = (i, id) => {
    const cur = posts[i].channels
    const next = cur.includes(id) ? cur.filter((c) => c !== id) : [...cur, id]
    if (next.length) edit(i, { channels: next })
  }
  const themeCount = new Set(posts.map((p) => p.theme)).size

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        <span className="font-bold text-text">{posts.length} posts</span> across {themeCount} themes. Change anything before adding it to the planner.
      </p>
      {problems.length > 0 && (
        <ul className="space-y-0.5 rounded-ui bg-warn/10 px-3 py-2 text-xs text-warn">
          {problems.slice(0, 5).map((p) => <li key={p}>{p}</li>)}
          {problems.length > 5 && <li>…and {problems.length - 5} more</li>}
        </ul>
      )}

      <div className="max-h-[50vh] overflow-auto rounded-ui border border-line">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="sticky top-0 bg-card">
            <tr className="text-left font-mono text-[10px] uppercase tracking-wider text-muted">
              <th className="px-3 py-2 font-normal">When</th>
              <th className="px-2 py-2 font-normal">Theme</th>
              <th className="px-2 py-2 font-normal">Post</th>
              <th className="px-2 py-2 font-normal">Channels</th>
              <th className="px-2 py-2 font-normal" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {posts.map((p, i) => (
              <tr key={i} className="align-top">
                <td className="whitespace-nowrap px-3 py-2">
                  <p className="font-semibold">{niceDate(p.date)}</p>
                  <div className="mt-1 w-28"><TimePicker compact value={p.time} onChange={(t) => edit(i, { time: t })} /></div>
                </td>
                <td className="px-2 py-2">
                  <select value={p.theme} onChange={(e) => edit(i, { theme: e.target.value })} className="w-36 rounded-md border border-line bg-page px-1.5 py-1 text-xs">
                    {themes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                  <span className="mt-1 block h-1 w-36 rounded" style={{ background: themeById[p.theme]?.color }} />
                </td>
                <td className="px-2 py-2">
                  <input value={p.title} onChange={(e) => edit(i, { title: e.target.value })} className="w-full rounded-md border border-line bg-page px-2 py-1 text-sm font-semibold" />
                  <p className="mt-1 flex items-center gap-1 text-[11px] text-muted"><Sparkles size={10} className="text-brand" /> {p.why}</p>
                </td>
                <td className="px-2 py-2">
                  <div className="flex w-40 flex-wrap gap-1">
                    {channels.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        title={c.name}
                        onClick={() => toggleChannel(i, c.id)}
                        aria-pressed={p.channels.includes(c.id)}
                        className={clsx('rounded-md border p-1 transition', p.channels.includes(c.id) ? 'border-brand bg-brand/10' : 'border-line opacity-35 grayscale hover:opacity-70')}
                      >
                        <BrandLogo id={c.id} size={15} title={c.name} />
                      </button>
                    ))}
                  </div>
                </td>
                <td className="px-2 py-2">
                  <button type="button" aria-label="Remove post" onClick={() => setPosts(posts.filter((_, j) => j !== i))} className="rounded-md p-1 text-muted hover:bg-danger-bg hover:text-danger">
                    <Trash2 size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between border-t border-line pt-4">
        <button type="button" onClick={onBack} className="flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-text">
          <ArrowLeft size={15} /> Start over
        </button>
        <button type="button" disabled={!posts.length} onClick={onAdd} className="rounded-ui bg-brand px-4 py-2.5 text-sm font-bold text-on-brand hover:bg-brand-hover disabled:opacity-40">
          Add {posts.length} posts to planner
        </button>
      </div>
    </div>
  )
}

// The whole "Plan with AI" flow: source -> AI -> preview -> add
export default function AiPlanDialog({ onClose, onAdd }) {
  const [source, setSource] = useState('upload')
  const [busy, setBusy] = useState(false)
  const [posts, setPosts] = useState(null)
  const [problems, setProblems] = useState([])
  const company = useCompanyStore((st) => st.company)

  const plan = async (slots, issues) => {
    setBusy(true)
    setProblems(issues)
    const { posts: planned, aiError } = await generatePlan(slots, companyById[company].name)
    if (aiError) setProblems([...issues, `AI could not write the ideas (${aiError}) so the built-in idea bank was used.`])
    setPosts(planned)
    setBusy(false)
  }

  return (
    <Modal title="Plan with AI" onClose={onClose} wide>
      <div className="px-6 py-5">
        {busy ? (
          <div className="flex flex-col items-center gap-3 py-16 text-center">
            <LoaderCircle size={26} className="animate-spin text-brand" />
            <p className="font-bold">Planning your posts…</p>
            <p className="text-xs text-muted">Choosing ideas, channels and the best time for each one.</p>
          </div>
        ) : posts ? (
          <Preview posts={posts} setPosts={setPosts} problems={problems} onBack={() => setPosts(null)} onAdd={() => onAdd(posts)} />
        ) : (
          <div className="space-y-5">
            <p className="text-sm text-muted">
              Give the posting dates and themes. AI fills in the post ideas, the channels and the best time to post. You can edit everything before it’s added.
            </p>
            <div className="flex rounded-ui border border-line bg-page p-1">
              {[['upload', 'Upload a schedule'], ['pattern', 'Set a pattern']].map(([id, label]) => (
                <button key={id} type="button" onClick={() => setSource(id)}
                  className={clsx('flex-1 rounded-lg py-2 text-sm font-semibold', source === id ? 'bg-card text-text shadow-sm' : 'text-muted')}>
                  {label}
                </button>
              ))}
            </div>
            {source === 'upload' ? <UploadSource onSlots={plan} /> : <PatternSource onSlots={plan} />}
          </div>
        )}
      </div>
    </Modal>
  )
}
