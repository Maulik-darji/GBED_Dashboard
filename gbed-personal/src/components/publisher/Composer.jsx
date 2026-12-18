import clsx from 'clsx'
import { AlertCircle, CalendarClock, FlaskConical, Loader2, Save, Send, Sparkles, X, Zap } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import BrandLogo from '../ui/BrandLogo'
import { Card, CardHeader } from '../ui/Card'
import { checkPost, createPost, updatePost, writeWithAi } from '../../services/social'

const tones = ['Professional', 'Friendly', 'Celebratory']
const empty = { title: '', text: '', link: '', imageUrl: '', videoUrl: '', variants: {}, channels: ['linkedin'], dryRun: true, scheduledAt: null }

// "2026-12-17T15:30" for <input type="datetime-local">, in this Mac's time zone
const toLocalInput = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

// Template used when the AI is not set up, so the flow can still be tried
const templateDraft = (topic, tone) => {
  const open = { Professional: `${topic}.`, Friendly: `Here’s something I’m excited about: ${topic.toLowerCase()}!`, Celebratory: `Big moment — ${topic.toLowerCase()}! 🎉` }[tone]
  return `${open}\n\nSharing this as a test of automatic posting from my dashboard.\n\n#Automation #SocialMedia`
}

// Opens with `start` (Edit, or a draft sent from AI Poster); give it a new `key` to start over.
// `typedRef` says whether there is unsaved text in the form.
export default function Composer({ platforms, isAdmin, aiReady, start, typedRef, onSaved, onCancelEdit }) {
  const [post, setPost] = useState(() => ({ ...empty, ...start?.post }))
  const [separate, setSeparate] = useState(() => Object.keys(start?.post?.variants || {}).length > 0)
  const [topic, setTopic] = useState(start?.topic || '')
  const [tone, setTone] = useState(tones[0])
  const [when, setWhen] = useState(() => toLocalInput(start?.post?.scheduledAt))
  const [readiness, setReadiness] = useState({})
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [aiNote, setAiNote] = useState('')
  const editingId = start?.id || null

  useEffect(() => { 
    const before = start?.post?.variants || {}
    typedRef.current = (Boolean(post.text.trim()) && post.text !== start?.post?.text)
      || Object.entries(post.variants).some(([c, v]) => v?.text?.trim() && v.text !== before[c]?.text)
  }, [typedRef, post.text, post.variants, start])

  const set = (k) => (e) => setPost((p) => ({ ...p, [k]: e.target.value }))
  const byId = useMemo(() => Object.fromEntries(platforms.map((p) => [p.id, p])), [platforms])
  const toggle = (id) => setPost((p) => ({ ...p, channels: p.channels.includes(id) ? p.channels.filter((c) => c !== id) : [...p.channels, id] }))
  const textFor = (c) => (separate ? post.variants[c]?.text ?? post.text : post.text)
  const setVariant = (c, text) => setPost((p) => ({ ...p, variants: { ...p.variants, [c]: { ...p.variants[c], text } } }))

  // What goes to the server: shared text, plus a text per platform when they differ
  const payload = useMemo(() => {
    const variants = separate ? Object.fromEntries(post.channels.map((c) => [c, { text: post.variants[c]?.text ?? post.text, title: '' }])) : {}
    return { ...post, variants, scheduledAt: when ? new Date(when).toISOString() : null }
  }, [post, separate, when])

  // Live check against each platform's rules (debounced)
  useEffect(() => {
    if (!post.channels.length || (!post.text.trim() && !separate && !post.imageUrl && !post.videoUrl)) {
      setReadiness({})
      return
    }
    const t = setTimeout(() => {
      checkPost(payload).then(setReadiness).catch(() => setReadiness({}))
    }, 500)
    return () => clearTimeout(t)
  }, [payload, post.channels.length, post.text, post.imageUrl, post.videoUrl, separate])

  const generate = async () => {
    if (topic.trim().length < 3) return setError('Write what the post is about first.')
    if (!post.channels.length) return setError('Pick at least one platform.')
    setError('')
    setAiNote('')
    if (!aiReady) {
      setSeparate(false)
      setPost((p) => ({ ...p, title: p.title || topic.trim().slice(0, 60), text: templateDraft(topic.trim(), tone) }))
      setAiNote('AI is not set up (no GROQ_API_KEY), so a simple template was used.')
      return
    }
    setBusy('ai')
    try {
      const { drafts, model } = await writeWithAi({ topic: topic.trim(), tone, channels: post.channels })
      const first = drafts[post.channels[0]]
      setPost((p) => ({ ...p, title: p.title || drafts.youtube?.title || first?.title || topic.trim().slice(0, 60), text: first?.text || p.text, variants: drafts }))
      setSeparate(post.channels.length > 1)
      setAiNote(`Written by ${model}, one version per platform. Read it and edit anything before it goes out.`)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  const save = async (mode) => {
    setError('')
    if (mode === 'schedule' && !when) return setError('Pick a date and time first.')
    if (mode === 'schedule' && new Date(when) < new Date()) return setError('That time has already passed.')
    if (mode === 'now' && !payload.dryRun && !window.confirm(`Post this for real to ${post.channels.map((c) => byId[c]?.name).join(', ')} now?`)) return
    const past = !when || new Date(when) <= new Date()
    if (editingId && start.post.status === 'approved' && past && !window.confirm(`This post is approved and ${when ? 'that time has passed' : 'has no posting time'}, so it goes out straight away. Save?`)) return
    setBusy(mode)
    try {
      const saved = editingId ? await updatePost(editingId, payload, start.post.history?.length) : await createPost(payload, mode)
      onSaved(saved, editingId ? 'updated' : mode)
      if (!editingId) {
        setPost((p) => ({ ...empty, channels: p.channels, dryRun: p.dryRun }))
        setSeparate(false)
        setTopic('')
        setWhen('')
        setAiNote('')
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  const field = 'w-full rounded-ui border border-line bg-page px-3 py-2.5 text-sm outline-none focus:border-brand'
  const label = 'mb-1.5 block text-xs font-semibold text-muted'
  const blocked = post.channels.some((c) => readiness[c]?.problems?.length)

  return (
    <Card>
      <CardHeader title={editingId ? 'Edit post' : 'Create a post'} note={editingId ? <button type="button" onClick={onCancelEdit} className="inline-flex items-center gap-1 font-bold text-muted hover:text-text"><X size={13} /> Stop editing</button> : 'goes to your own accounts'} />

      {/* Everything waits while a save is running, so nothing is sent twice or lost */}
      <fieldset disabled={Boolean(busy)} className="min-w-0 space-y-4">
        {!editingId && (
          <div className="rounded-ui border border-line bg-page p-3">
            <span className={label}>Write it with AI</span>
            <div className="flex flex-wrap gap-2">
              <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="What is the post about? e.g. I finished my first marathon" className={`${field} min-w-[220px] flex-1 bg-card`} />
              <select value={tone} onChange={(e) => setTone(e.target.value)} className={`${field} w-auto bg-card`}>
                {tones.map((t) => <option key={t}>{t}</option>)}
              </select>
              <button type="button" onClick={generate} disabled={busy === 'ai'} className="flex items-center gap-2 rounded-ui bg-text px-4 py-2 text-sm font-bold text-card hover:opacity-90 disabled:opacity-50">
                {busy === 'ai' ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />} {aiReady ? 'Write with AI' : 'Write from template'}
              </button>
            </div>
            {aiNote && <p className="mt-2 text-xs text-muted">{aiNote}</p>}
          </div>
        )}

        <div>
          <span className={label}>Post to</span>
          <div className="flex flex-wrap gap-2">
            {platforms.map((p) => (
              <button key={p.id} type="button" onClick={() => toggle(p.id)}
                title={p.ready ? '' : 'Not connected yet'}
                className={clsx('flex items-center gap-2 rounded-ui border px-3 py-1.5 text-sm font-semibold transition',
                  post.channels.includes(p.id) ? 'border-brand bg-brand/10' : 'border-line text-muted hover:text-text')}>
                <BrandLogo id={p.id} size={15} title={p.name} /> {p.name}
                {!p.ready && <span className="h-1.5 w-1.5 rounded-full bg-muted" aria-label="not connected" />}
              </button>
            ))}
          </div>
        </div>

        <label className="block">
          <span className={label}>Title <span className="font-normal">(your label; also the YouTube video title)</span></span>
          <input value={post.title} onChange={set('title')} maxLength={150} className={field} />
        </label>

        {post.channels.length > 1 && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={separate} onChange={(e) => setSeparate(e.target.checked)} className="accent-[var(--brand)]" />
            A different text for each platform
          </label>
        )}

        {separate ? (
          post.channels.map((c) => (
            <label key={c} className="block">
              <span className={clsx(label, 'flex items-center gap-1.5')}><BrandLogo id={c} size={13} title={byId[c]?.name} /> {byId[c]?.name} text <Count n={textFor(c).length} max={byId[c]?.limit} /></span>
              <textarea value={textFor(c)} onChange={(e) => setVariant(c, e.target.value)} rows={5} className={`${field} resize-y leading-relaxed`} />
            </label>
          ))
        ) : (
          <label className="block">
            <span className={clsx(label, 'flex items-center gap-2')}>Post text <Count n={post.text.length} max={Math.min(...post.channels.map((c) => byId[c]?.limit || Infinity))} /></span>
            <textarea value={post.text} onChange={set('text')} rows={7} placeholder="Write the post, or let the AI write it above." className={`${field} resize-y leading-relaxed`} />
          </label>
        )}

        <div className="grid gap-3 md:grid-cols-3">
          <label className="block">
            <span className={label}>Link <span className="font-normal">(optional)</span></span>
            <input value={post.link} onChange={set('link')} placeholder="https://…" className={field} />
          </label>
          <label className="block">
            <span className={label}>Image link <span className="font-normal">(public https)</span></span>
            <input value={post.imageUrl} onChange={set('imageUrl')} placeholder="https://…/photo.jpg" className={field} />
          </label>
          <label className="block">
            <span className={label}>Video link <span className="font-normal">(public https)</span></span>
            <input value={post.videoUrl} onChange={set('videoUrl')} placeholder="https://…/clip.mp4" className={field} />
          </label>
        </div>
        <p className="-mt-2 text-xs text-muted">Instagram and Facebook fetch media from the link themselves, so it must open in a private browser window (not a file on this Mac).</p>

        {post.channels.length > 0 && Object.keys(readiness).length > 0 && (
          <ul className="space-y-1.5 rounded-ui border border-line bg-page p-3 text-xs">
            {post.channels.map((c) => {
              const r = readiness[c] || { problems: [], warnings: [] }
              return (
                <li key={c} className="flex items-start gap-2">
                  <BrandLogo id={c} size={13} title={byId[c]?.name} />
                  {r.problems.length ? <span className="text-danger">{r.problems.join(' ')}</span> : <span className="text-good">Ready{r.warnings.length ? <span className="text-warn"> · {r.warnings.join(' ')}</span> : ''}</span>}
                </li>
              )
            })}
          </ul>
        )}

        <label className={clsx('flex items-start gap-2 rounded-ui border p-3 text-sm', post.dryRun ? 'border-info/40 bg-info/10' : 'border-warn/40 bg-warn/10')}>
          <input type="checkbox" checked={post.dryRun} onChange={(e) => setPost((p) => ({ ...p, dryRun: e.target.checked }))} className="mt-0.5 accent-[var(--brand)]" />
          <span>
            <span className="flex items-center gap-1.5 font-bold"><FlaskConical size={14} /> Test run only</span>
            <span className="block text-xs text-muted">{post.dryRun ? 'Checks each account and shows exactly what would be sent. Nothing is posted.' : 'Off: this will really be posted to the accounts above.'}</span>
          </span>
        </label>

        <div className="flex flex-wrap items-end gap-2 border-t border-line pt-4">
          <label className="block">
            <span className={label}>Post at <span className="font-normal">(for Schedule)</span></span>
            <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className={`${field} w-auto`} />
          </label>
          <span className="flex-1" />
          {editingId ? (
            <Btn onClick={() => save('update')} busy={busy === 'update'} icon={Save} primary>Save changes</Btn>
          ) : (
            <>
              <Btn onClick={() => save('draft')} busy={busy === 'draft'} icon={Save}>Save draft</Btn>
              <Btn onClick={() => save('submit')} busy={busy === 'submit'} icon={Send}>Send for approval</Btn>
              {isAdmin && <Btn onClick={() => save('schedule')} busy={busy === 'schedule'} icon={CalendarClock} disabled={blocked}>Schedule</Btn>}
              {isAdmin && <Btn onClick={() => save('now')} busy={busy === 'now'} icon={Zap} primary disabled={blocked}>{post.dryRun ? 'Test now' : 'Post now'}</Btn>}
            </>
          )}
        </div>

        {error && (
          <div role="alert" className="flex items-center gap-2 rounded-ui bg-danger-bg px-3 py-2.5 text-sm text-danger">
            <AlertCircle size={16} className="shrink-0" /> {error}
          </div>
        )}
      </fieldset>
    </Card>
  )
}

function Count({ n, max }) {
  if (!Number.isFinite(max)) return null
  return <span className={clsx('ml-auto font-mono font-normal', n > max ? 'text-danger' : 'text-muted')}>{n}/{max}</span>
}

function Btn({ children, onClick, busy, icon: Icon, primary, disabled }) {
  return (
    <button type="button" onClick={onClick} disabled={busy || disabled}
      className={clsx('flex items-center gap-1.5 rounded-ui px-3.5 py-2 text-sm font-bold transition disabled:opacity-40',
        primary ? 'bg-brand text-on-brand hover:bg-brand-hover' : 'border border-line hover:bg-hover')}>
      {busy ? <Loader2 size={14} className="animate-spin" /> : <Icon size={14} />} {children}
    </button>
  )
}
