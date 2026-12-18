import clsx from 'clsx'
import { Check, Copy, Sparkles, Trash2 } from 'lucide-react'
import BrandLogo from '../../components/ui/BrandLogo'
import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Card, CardHeader } from '../../components/ui/Card'
import { ChannelChip } from '../../components/ui/Chip'
import PageHeader from '../../components/ui/PageHeader'
import SampleNote from '../../components/ui/SampleNote'
import { channels } from '../../config/platforms'
import { sampleDrafts } from '../../data/drafts'
import { themeById, themes } from '../../data/planner'
import { useCompanyStore } from '../../store/companyStore'

const tones = ['Professional', 'Friendly', 'Celebratory']

// Character limits per channel, used by the content check
const limits = { x: 280, instagram: 2200, linkedin: 3000, facebook: 63206, youtube: 5000 }

// Placeholder "AI" — builds a draft from a template until the real model is connected.
function makeDraft({ topic, theme, tone }) {
  const t = themeById[theme]
  const open = {
    Professional: `${topic}.`,
    Friendly: `Here’s something we’re proud of: ${topic.toLowerCase()}!`,
    Celebratory: `Big moment for the team — ${topic.toLowerCase()}! 🎉`,
  }[tone]
  const tag = '#' + t.name.replace(/[^a-z]/gi, '')
  return `${open}\n\nAt Patel Infrastructure, ${t.description.toLowerCase()} This is part of how we build with care, on time, every time.\n\n${tag} #PatelInfra #BuildingIndia`
}

// "AI for understanding our content": quick checks on the draft text.
function checkContent(text, selected) {
  const words = text.trim() ? text.trim().split(/\s+/).length : 0
  const hashtags = (text.match(/#\w+/g) || []).length
  const tooLong = selected.filter((c) => text.length > limits[c])
  return [
    { label: 'Length', value: `${text.length} characters · ${words} words`, ok: words >= 15, tip: 'Aim for at least 15 words.' },
    { label: 'Hashtags', value: `${hashtags} used`, ok: hashtags >= 1 && hashtags <= 5, tip: 'Use 1–5 hashtags.' },
    { label: 'Channel limits', value: tooLong.length ? `Too long for ${tooLong.join(', ')}` : 'Fits every selected channel', ok: !tooLong.length, tip: 'Shorten it, or post a short version there.' },
    { label: 'Brand mention', value: /patel/i.test(text) ? 'Mentions Patel' : 'No brand mention', ok: /patel/i.test(text), tip: 'Mention Patel Infrastructure once.' },
  ]
}

export default function Poster() {
  const location = useLocation()
  const [topic, setTopic] = useState(location.state?.topic || '')
  const [theme, setTheme] = useState(themes[0].id)
  const [tone, setTone] = useState(tones[0])
  const [selected, setSelected] = useState(['instagram', 'linkedin'])
  const [text, setText] = useState('')
  const company = useCompanyStore((st) => st.company)
  const [allDrafts, setDrafts] = useState(sampleDrafts)
  const drafts = allDrafts.filter((d) => d.company === company) // this company's drafts
  const [copied, setCopied] = useState(null)

  const toggleChannel = (id) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))

  const generate = (e) => {
    e.preventDefault()
    setText(makeDraft({ topic: topic.trim(), theme, tone }))
  }

  const save = () => {
    setDrafts((d) => [{ id: Date.now(), company, title: topic.trim() || 'Untitled post', theme, channels: selected, text }, ...d])
    setText('')
    setTopic('')
  }

  const copy = async (d) => {
    await navigator.clipboard?.writeText(d.text)
    setCopied(d.id)
    setTimeout(() => setCopied(null), 1500)
  }

  const checks = checkContent(text, selected)
  const field = 'w-full rounded-ui border border-line bg-page px-3 py-2.5 text-sm outline-none focus:border-brand'

  return (
    <>
      <PageHeader title="AI Center ·" strong="Poster" subtitle="Generate our posts, check them, and keep drafts ready for the planner." />

      <div className="space-y-5 p-4 md:p-6">
        <SampleNote>The AI writer is not connected yet. “Generate draft” uses a simple template so you can try the flow.</SampleNote>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Card>
            <CardHeader title="Create a post" />
            <form onSubmit={generate} className="space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-muted">What is the post about?</span>
                <input value={topic} onChange={(e) => setTopic(e.target.value)} required placeholder="e.g. Tower B topping-out ceremony" className={field} />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-muted">Theme</span>
                  <select value={theme} onChange={(e) => setTheme(e.target.value)} className={field}>
                    {themes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </label>
                <div>
                  <span className="mb-1.5 block text-xs font-semibold text-muted">Tone</span>
                  <div className="grid grid-cols-3 gap-1 rounded-ui border border-line bg-page p-1">
                    {tones.map((t) => (
                      <button key={t} type="button" onClick={() => setTone(t)}
                        className={clsx('rounded-lg py-1.5 text-xs font-semibold', tone === t ? 'bg-card text-text shadow-sm' : 'text-muted')}>
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-semibold text-muted">Post to</span>
                <div className="flex flex-wrap gap-2">
                  {channels.map((c) => (
                    <button key={c.id} type="button" onClick={() => toggleChannel(c.id)}
                      className={clsx('flex items-center gap-2 rounded-ui border px-3 py-1.5 text-sm font-semibold transition',
                        selected.includes(c.id) ? 'border-brand bg-brand/10' : 'border-line text-muted hover:text-text')}>
                      <BrandLogo id={c.id} size={15} title={c.name} />
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>

              <button type="submit" className="flex items-center gap-2 rounded-ui bg-brand px-4 py-2.5 text-sm font-bold text-on-brand hover:bg-brand-hover">
                <Sparkles size={15} /> Generate draft
              </button>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-muted">Draft (you can edit it)</span>
                <textarea value={text} onChange={(e) => setText(e.target.value)} rows={7} placeholder="Your draft appears here." className={`${field} resize-y leading-relaxed`} />
              </label>

              <div className="flex justify-end">
                <button type="button" onClick={save} disabled={!text.trim() || !selected.length}
                  className="rounded-ui border border-line px-4 py-2 text-sm font-bold transition hover:bg-hover disabled:opacity-40">
                  Save to drafts
                </button>
              </div>
            </form>
          </Card>

          <Card>
            <CardHeader title="Content check" note="updates as you type" />
            {!text.trim() ? (
              <p className="py-8 text-center text-sm text-muted">Generate or write a draft to see the check.</p>
            ) : (
              <ul className="space-y-3">
                {checks.map((c) => (
                  <li key={c.label} className="flex gap-3 rounded-ui border border-line bg-page p-3">
                    <span className={clsx('mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold',
                      c.ok ? 'bg-good/15 text-good' : 'bg-warn/15 text-warn')}>
                      {c.ok ? '✓' : '!'}
                    </span>
                    <div>
                      <p className="text-sm font-bold">{c.label}</p>
                      <p className="text-xs text-muted">{c.value}</p>
                      {!c.ok && <p className="mt-1 text-xs text-warn">{c.tip}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card>
          <CardHeader title="Drafts" note={`${drafts.length} saved`} />
          <ul className="divide-y divide-line">
            {drafts.map((d) => (
              <li key={d.id} className="flex flex-wrap items-start gap-4 py-3">
                <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: themeById[d.theme].color }} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold">{d.title}</p>
                  <p className="line-clamp-2 whitespace-pre-line text-xs text-muted">{d.text}</p>
                </div>
                <div className="flex gap-1">{d.channels.map((c) => <ChannelChip key={c} id={c} />)}</div>
                <div className="flex gap-1">
                  <button type="button" onClick={() => copy(d)} aria-label="Copy text" className="rounded-lg p-1.5 text-muted hover:bg-hover hover:text-text">
                    {copied === d.id ? <Check size={15} className="text-good" /> : <Copy size={15} />}
                  </button>
                  <button type="button" onClick={() => setDrafts((all) => all.filter((x) => x.id !== d.id))} aria-label="Delete draft" className="rounded-lg p-1.5 text-muted hover:bg-danger-bg hover:text-danger">
                    <Trash2 size={15} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  )
}
