import clsx from 'clsx'
import { Inbox, PanelLeft, Send, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import AiActivity from '../../components/poster/AiActivity'
import ChatComposer from '../../components/poster/ChatComposer'
import ChatHistory from '../../components/poster/ChatHistory'
import ChatTurn, { Ask, Reply } from '../../components/poster/ChatTurn'
import PostDialog from '../../components/poster/PostDialog'
import PostPreviews from '../../components/poster/PostPreviews'
import ReviewDialog from '../../components/poster/ReviewDialog'
import { companyById } from '../../config/companies'
import { themeById, themes } from '../../data/planner'
import usePageState from '../../hooks/usePageState'
import { writeWithAi } from '../../services/ai'
import { dropChat, historyKey, keepChat, readChats } from '../../services/chatHistory'
import { loadPosts, postAction } from '../../services/posterPosts'
import { useAuthStore } from '../../store/authStore'
import { useCompanyStore } from '../../store/companyStore'

const tones = ['Professional', 'Friendly', 'Celebratory']
const themeOptions = [{ value: 'none', label: 'No theme' }, ...themes.map((t) => ({ value: t.id, label: t.name }))]

// Character limits per channel, used by the content check
const limits = { x: 280, instagram: 2200, linkedin: 3000, facebook: 63206, youtube: 5000 }

// Used when AI is off or fails.
function makeDraft({ topic, theme, tone }) {
  const t = themeById[theme]
  const open = {
    Professional: `${topic}.`,
    Friendly: `Here’s something we’re proud of: ${topic.toLowerCase()}!`,
    Celebratory: `Big moment for the team — ${topic.toLowerCase()}! 🎉`,
  }[tone]
  if (!t) return `${open}\n\n#PatelInfra #BuildingIndia`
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
    { label: 'Hashtags', value: `${hashtags} hashtag${hashtags === 1 ? '' : 's'}`, ok: hashtags >= 1 && hashtags <= 5, tip: 'Use 1–5 hashtags.' },
    { label: 'Channel limits', value: tooLong.length ? `Too long for ${tooLong.join(', ')}` : 'Fits every selected channel', ok: !tooLong.length, tip: 'Shorten it, or post a short version there.' },
    { label: 'Brand mention', value: /patel/i.test(text) ? 'Mentions Patel' : 'No brand mention', ok: /patel/i.test(text), tip: 'Mention Patel Infrastructure once.' },
  ]
}

// Drafts used to be kept only in this browser; they are moved to the server once
const OLD_DRAFTS_KEY = 'gbed-poster-drafts'
let moving = null

async function moveOldDrafts() {
  let old = []
  try {
    old = JSON.parse(localStorage.getItem(OLD_DRAFTS_KEY)) || []
  } catch { /* unreadable: nothing to move */ }
  const mine = old.filter((d) => typeof d.id === 'number' && d.id > 1e12 && d.text?.trim() && d.channels?.length)
  // Each one leaves this browser as soon as it is saved, so a failure half way never copies any twice
  for (const d of [...mine].reverse()) {
    await postAction('save', { title: d.title, text: d.text, theme: d.theme, company: d.company, channels: d.channels })
    mine.splice(mine.indexOf(d), 1)
    localStorage.setItem(OLD_DRAFTS_KEY, JSON.stringify(mine))
  }
  localStorage.removeItem(OLD_DRAFTS_KEY)
}

// The chat on screen. Each turn is a message and its answer:
//   { id, ask, text, draft, note, facts, media, activity }   draft: the answer is a post,
//   else `reply` is the answer to a question, or `note` says what went wrong
// `postId`: the saved post the newest draft belongs to; `seen`: the version of it
// this page knows, so an older copy never overwrites a newer one; `saved`: its text.
// `id` and `company` are set with the first turn; the history keeps it under them.
const emptyChat = { id: '', company: '', turns: [], title: '', postId: '', seen: '', saved: '' }
let seq = 0
const turnOf = (turn) => ({ id: `${Date.now()}-${seq++}`, ask: '', text: '', draft: true, ...turn })
const HISTORY_OPEN = 'gbed-poster-history-open'
const lastDraft = (turns) => turns.findLast((t) => t.draft)

const ideas = ['Tower B topping-out ceremony', 'Safety week at our sites', 'Welcome our new engineers', 'What is new in road construction']
const atBottom = () => document.documentElement.scrollHeight - window.innerHeight - window.scrollY < 120
const toBottom = () => setTimeout(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' }), 60)

// AI Poster as a chat: ask for a post, then ask for changes to it.
export default function Poster() {
  const location = useLocation()
  const navigate = useNavigate()
  const [input, setInput] = usePageState('poster.input', '', (v) => typeof v === 'string')
  const [chat, setChat] = usePageState('poster.chat', emptyChat, (v) => Array.isArray(v?.turns))
  const [theme, setTheme] = usePageState('poster.topicTheme', 'none', (v) => themeOptions.some((o) => o.value === v))
  const [tone, setTone] = usePageState('poster.tone', tones[0], (v) => tones.includes(v))
  const [selected, setSelected] = usePageState('poster.channels', ['instagram', 'linkedin'], Array.isArray)
  const [research, setResearch] = usePageState('poster.research', true, (v) => typeof v === 'boolean')
  const company = useCompanyStore((st) => st.company)
  const user = useAuthStore((st) => st.user)
  const admin = user?.role === 'admin'
  const [posts, setPosts] = useState([])
  const [linkedin, setLinkedin] = useState({ ready: false, testRun: false, account: '' })
  const [loaded, setLoaded] = useState(false)
  const [openId, setOpenId] = useState('')
  const [reviewing, setReviewing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState({ text: '', error: false })
  const [pending, setPending] = useState(null) // { ask, activity, from } while AI writes; `from`: an edited message, shown from that turn on
  const readingAt = useRef(null) // where the running activity list was scrolled up to
  const scrolledUp = useRef(false) // the page itself: following an answer only ever scrolls down
  useEffect(() => {
    let last = window.scrollY
    const onScroll = () => {
      if (window.scrollY < last) scrolledUp.current = true
      else if (atBottom()) scrolledUp.current = false
      last = window.scrollY
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  const run = useRef(0) // the newest request; an answer to an older (stopped) one is dropped

  const refresh = useCallback(
    () => (moving ??= moveOldDrafts().catch(() => { /* tried again next time */ }).finally(() => { moving = null }))
      .then(loadPosts)
      .then((d) => { setPosts(d.posts); setLinkedin(d.linkedin); setLoaded(true); return d.posts })
      .catch((err) => { setMessage({ text: err.message, error: true }) }),
    [],
  )
  useEffect(() => { refresh() }, [refresh])

  // Every chat is kept as it changes, so leaving one never loses it
  const email = user?.email || ''
  const [history, setHistory] = useState(() => readChats(email))
  const [docked, setDocked] = useState(() => localStorage.getItem(HISTORY_OPEN) !== '0')
  const [drawer, setDrawer] = useState(false)
  const keep = () => { if (chat.id && chat.turns.length) setHistory(keepChat(email, chat, { theme, tone, selected })) }
  useEffect(() => {
    if (!chat.turns.length) return undefined
    if (!chat.id) {
      setChat((c) => (c.id ? c : { ...c, id: crypto.randomUUID(), company }))
      return undefined
    }
    const timer = setTimeout(keep, 400) // not on every key while typing
    return () => clearTimeout(timer)
  }, [chat, theme, tone, selected]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onStorage = (e) => e.key === historyKey(email) && setHistory(readChats(email)) // another tab
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [email])

  const mine = posts.filter((p) => p.company === company) // this company's posts
  const waiting = admin ? mine.filter((p) => p.status === 'pending') : []
  // LinkedIn gave no clear answer: kept until someone has looked, so it can't go out twice
  const unclear = admin ? mine.filter((p) => p.status === 'publishing') : []
  const open = posts.find((p) => p.id === openId)

  const draft = lastDraft(chat.turns)
  const text = draft?.text || ''
  const post = chat.postId ? posts.find((p) => p.id === chat.postId) : null
  // Sent or published: it can't be changed here any more. Admins may still change a waiting one.
  const locked = Boolean(post) && !(['draft', 'rejected'].includes(post.status) || (admin && post.status === 'pending'))

  const reset = () => {
    run.current += 1
    setPending(null)
    setChat(emptyChat)
    setMessage({ text: '', error: false })
  }
  const newChat = () => {
    keep()
    reset()
    setDrawer(false)
  }
  const openChat = (entry) => {
    setDrawer(false)
    if (entry.id === chat.id) return
    newChat()
    const { theme: t, tone: n, selected: s } = entry.options || {}
    if (themeOptions.some((o) => o.value === t)) setTheme(t)
    if (tones.includes(n)) setTone(n)
    if (Array.isArray(s)) setSelected(s)
    setChat({ ...emptyChat, ...entry.chat })
    toBottom()
  }
  const deleteChat = (entry) => {
    if (!window.confirm(`Delete the chat “${entry.title}”? Posts you saved from it stay. This cannot be undone.`)) return
    if (entry.id === chat.id) reset()
    setHistory(dropChat(email, entry.id))
  }
  const hideHistory = useCallback(() => {
    if (!window.matchMedia('(min-width: 1280px)').matches) return setDrawer(false)
    localStorage.setItem(HISTORY_OPEN, '0')
    setDocked(false)
  }, [])
  const showHistory = () => {
    if (!window.matchMedia('(min-width: 1280px)').matches) return setDrawer(true)
    localStorage.setItem(HISTORY_OPEN, '1')
    setDocked(true)
  }
  // A chat belongs to one company: after switching, its chat stays in that company's history
  useEffect(() => {
    if (chat.company && chat.company !== company) newChat()
  }, [company]) // eslint-disable-line react-hooks/exhaustive-deps

  // AI writes it when a key is set on the server; otherwise the template. One
  // draft is saved for all the picked channels, so it is written for the one
  // with the tightest length limit. `before`: the turns it follows; with a
  // draft among them, the message is a change to that draft.
  // `replace`: an edited message; once answered, it takes the place of what came after.
  const send = async (ask, before = chat.turns, replace = false) => {
    const from = replace ? before.length : undefined
    const base = lastDraft(before)
    const previous = base?.text.trim() || ''
    const id = ++run.current
    const started = Date.now()
    const activity = []
    readingAt.current = null
    scrolledUp.current = false
    setPending({ ask, activity: [], from })
    setMessage({ text: '', error: false })
    toBottom()
    const log = (line) => {
      if (run.current !== id) return
      activity.push({ kind: line.kind, text: line.text, at: (Date.now() - started) / 1000 })
      setPending({ ask, activity: [...activity], from })
      if (readingAt.current === null && !scrolledUp.current) toBottom()
    }
    const channel = [...(selected.length ? selected : ['linkedin'])].sort((a, b) => limits[a] - limits[b])[0]
    const facts = before.findLast((t) => t.facts)?.facts || ''
    const history = before.slice(-6).map((t) => [t.ask && `Person: ${t.ask}`, t.reply ? `You: ${t.reply.slice(0, 300)}` : t.draft && 'You: (wrote a post)'].filter(Boolean).join('\n')).join('\n')
    let turn
    try {
      const result = await writeWithAi({
        topic: ask, theme: themeById[theme]?.name, tone, company: companyById[post?.company || company].name, channels: [channel], postTo: selected, ...(history && { history }),
        ...(previous ? { previous, facts } : { research }),
      }, log)
      const written = result.drafts[channel]?.text
      if (!written && !result.reply) throw new Error('AI gave an empty answer. Try again.')
      log({ kind: 'step', text: 'Done' })
      turn = !written ? { draft: false, reply: result.reply } : {
        text: written, media: result.media, facts: previous ? '' : result.facts,
        note: result.researchNote || `Written by AI (${result.model})${!previous && result.facts ? ' after searching the web' : ''}. Check the facts before you use it.`,
      }
    } catch (err) {
      log({ kind: 'step', text: `Stopped: ${err.message}` })
      // The template only stands in when there is no AI, and never replaces a draft
      turn = err.status === 503 && !previous
        ? { text: makeDraft({ topic: ask, theme, tone }), note: 'AI is not set up yet, so a simple template was used.' }
        : { draft: false, note: err.message }
    }
    if (run.current !== id) return
    const place = readingAt.current
    const follow = place === null && !scrolledUp.current // scrolled up to read something: stay there
    setPending(null)
    if (replace && turn.draft === false && !turn.reply) {
      // No answer: the chat stays as it was, and the new wording is not lost
      setInput((v) => v || ask)
      setMessage({ text: `${turn.note} Your chat is unchanged.`, error: true })
      return
    }
    setChat((c) => ({
      ...c,
      title: (replace && !previous ? '' : c.title) || (turn.draft === false ? '' : ask.slice(0, 120)),
      turns: [...(replace ? before : c.turns), turnOf({ ask, activity, ...turn, readingAt: place })],
      // A new text after a post that was sent or published is a new post
      ...(locked && turn.draft !== false && { postId: '', seen: '', saved: '' }),
    }))
    if (follow) toBottom()
  }
  const stop = () => {
    run.current += 1
    if (pending?.from === undefined) setInput((v) => v || pending?.ask || '')
    setPending(null)
  }

  const setText = (value) => setChat((c) => {
    const at = lastDraft(c.turns)?.id
    return { ...c, turns: c.turns.map((t) => (t.id === at ? { ...t, text: value } : t)) }
  })

  // Runs one action on the server, then reloads the posts
  const act = async (task, done) => {
    setSaving(true)
    setMessage({ text: '', error: false })
    try {
      const result = await task()
      await refresh()
      if (done) setMessage({ text: done, error: false })
      return result
    } catch (err) {
      setMessage({ text: err.message, error: true })
    } finally {
      setSaving(false)
    }
  }

  // Saves the newest draft; the chat stays linked to it, so saving again updates the same post
  const store = async (action) => {
    try {
      const { post: saved } = await postAction(action, {
        id: chat.postId || undefined, updatedAt: chat.postId ? chat.seen : undefined,
        title: chat.title || text.trim().split('\n')[0].slice(0, 120), theme, company: post?.company || company, channels: selected, text,
      })
      setChat((c) => ({ ...c, postId: saved.id, seen: saved.updatedAt, saved: text }))
      return saved
    } catch (err) {
      if (err.status !== 404 || !chat.postId) throw err
      setChat((c) => ({ ...c, postId: '', seen: '', saved: '' }))
      throw new Error(`${err.message} Save again to keep your text as a new post.`, { cause: err })
    }
  }
  const save = () => act(() => store('save'), 'Saved. Your drafts are in the Content calendar.')
  const submit = () => act(() => store('submit'), 'Sent to the admins for approval.')
  const postNow = () => act(() => store('save')).then((saved) => saved && setOpenId(saved.id))

  /** Opens a saved post as a chat. */
  const edit = (p) => {
    if (p.id === chat.postId && p.updatedAt === chat.seen) return // already on screen
    const before = history.find((e) => e.chat.postId === p.id && e.chat.seen === p.updatedAt)
    if (before) return openChat(before) // the chat it was written in
    newChat()
    setTheme(themeById[p.theme] ? p.theme : 'none')
    setSelected(p.channels)
    setChat({ ...emptyChat, turns: [turnOf({ text: p.text, note: 'Your saved post. Edit it, or tell me what to change.' })], title: p.title, postId: p.id, seen: p.updatedAt, saved: p.text })
  }
  const remove = (p) => {
    if (!window.confirm(`Delete “${p.title}”? This cannot be undone.`)) return
    act(async () => {
      await postAction('delete', { id: p.id })
      if (p.id === chat.postId) reset()
    }, 'Deleted.')
  }

  // Links that open this page, each used once:
  //   state.topic   a topic from another page (e.g. AI Researcher) fills the box
  //   state.fresh   "Add another post" / "Create post" starts a new chat
  //   ?post=…       a draft picked in the Content calendar opens
  const used = useRef(null)
  const picked = new URLSearchParams(location.search).get('post')
  useEffect(() => {
    const { topic, fresh } = location.state || {}
    if ((!topic && !fresh && !picked) || (picked && !loaded) || used.current === location.key) return
    used.current = location.key
    if (picked) {
      const found = posts.find((p) => p.id === picked)
      if (found && !['published', 'publishing'].includes(found.status)) edit(found)
      else setMessage({ text: 'That post can no longer be edited.', error: true })
    } else {
      newChat()
      if (topic) setInput(topic)
    }
    navigate(location.pathname, { replace: true, state: null })
  }, [location, picked, loaded]) // eslint-disable-line react-hooks/exhaustive-deps

  const started = chat.turns.length > 0 || pending
  const blocked = saving || Boolean(pending) || !text.trim() || !selected.length
  const button = 'flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition disabled:opacity-40'
  const needsYou = waiting.length + unclear.length

  const composer = (
    <ChatComposer
      value={input}
      onChange={setInput}
      onSend={() => { send(input.trim()); setInput('') }}
      onStop={stop}
      writing={Boolean(pending)}
      placeholder={text.trim() ? 'Ask for a change, e.g. make it shorter' : 'What should the post be about?'}
      tone={{ value: tone, options: tones.map((t) => ({ value: t, label: t })), onChange: setTone }}
      theme={{ value: theme, options: themeOptions, onChange: setTheme }}
      picked={selected}
      onToggleChannel={(id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))}
      search={text.trim() ? null : { on: research, onChange: setResearch }}
    />
  )
  const status = message.text && <p role={message.error ? 'alert' : 'status'} className={clsx('mb-2 text-center text-sm font-semibold', message.error ? 'text-danger' : 'text-good')}>{message.text}</p>

  return (
    <div className="flex">
    <ChatHistory
      docked={docked}
      drawer={drawer}
      chats={history.filter((e) => e.company === company)}
      currentId={chat.id}
      busy={Boolean(pending) || saving}
      onOpen={openChat}
      onNew={newChat}
      onDelete={deleteChat}
      onHide={hideHistory}
    />
    <div className="flex min-h-[calc(100dvh-5.5rem)] min-w-0 flex-1 flex-col lg:min-h-[calc(100dvh-2rem)]">
      <header className="flex items-center gap-2 px-4 py-3">
        <button type="button" onClick={showHistory} aria-label="Show chat history" title="Show chat history" className={clsx('rounded-lg p-1.5 text-muted hover:bg-hover hover:text-text', docked && 'xl:hidden')}><PanelLeft size={18} /></button>
        <h1 className="text-lg font-bold">AI Poster</h1>
        <div className="ml-auto flex items-center gap-1">
          {needsYou > 0 && (
            <button type="button" onClick={() => setReviewing(true)} className="flex items-center gap-2 rounded-full border border-line bg-card px-3 py-1.5 text-sm font-semibold hover:bg-hover">
              <Inbox size={15} /> To review <span className="rounded-full bg-brand px-1.5 text-[11px] font-bold text-on-brand">{needsYou}</span>
            </button>
          )}
        </div>
      </header>

      {!started ? (
        <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-4 pb-24">
          <h2 className="mb-7 text-center text-[1.75rem] font-semibold tracking-tight">What should we post today?</h2>
          {status}
          {composer}
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {ideas.map((idea) => <button key={idea} type="button" onClick={() => setInput(idea)} className="rounded-full border border-line px-3.5 py-2 text-xs font-semibold text-muted hover:bg-hover hover:text-text">{idea}</button>)}
            <button type="button" onClick={() => setChat({ ...emptyChat, turns: [turnOf({})] })} className="rounded-full border border-line px-3.5 py-2 text-xs font-semibold text-muted hover:bg-hover hover:text-text">Write it myself</button>
          </div>
        </div>
      ) : (
        <>
          <div className="mx-auto w-full max-w-3xl flex-1 space-y-10 px-4 pb-8 pt-4">
            {chat.turns.slice(0, pending?.from).map((t, i) => (
              <ChatTurn
                key={t.id}
                turn={t}
                latest={t === draft}
                last={i === chat.turns.length - 1}
                onEditAsk={(ask) => send(ask, chat.turns.slice(0, i), true)}
                busy={Boolean(pending) || saving}
                preview={selected.length > 0 && <PostPreviews text={text} picked={selected} name={companyById[post?.company || company].brand} linkedin={linkedin} />}
                onEdit={locked || pending ? undefined : setText}
                onRetry={t.ask && i === chat.turns.length - 1 ? () => send(t.ask, chat.turns.slice(0, i)) : undefined}
                onUse={() => { setChat((c) => ({ ...c, turns: [...c.turns, turnOf({ text: t.text, media: t.media, note: 'Back to this earlier version.' })] })); toBottom() }}
              >
                {text.trim() && (
                  <ul aria-label="Content check" className="flex flex-wrap gap-1.5">
                    {checkContent(text, selected).map((c) => (
                      <li key={c.label} className={clsx('rounded-full px-2.5 py-1 text-[11px] font-semibold', c.ok ? 'bg-good/10 text-good' : 'bg-warn/15 text-text')}>
                        {c.ok ? '✓' : '!'} {c.value}{!c.ok && <span className="font-normal"> · {c.tip}</span>}
                      </li>
                    ))}
                  </ul>
                )}
                {post?.status === 'rejected' && post.note && <p className="text-sm font-semibold text-danger">Admin: {post.note}</p>}
                {locked && <p className="text-sm font-semibold text-muted">{{ pending: 'Waiting for an admin to approve it.', published: 'Published.' }[post.status] || 'Being posted. Check LinkedIn before you post it again.'}</p>}
                <div className="flex flex-wrap items-center gap-2">
                  {!locked && (
                    <>
                      <button type="button" onClick={admin ? postNow : submit} disabled={blocked} className={`${button} bg-brand text-on-brand hover:bg-brand-hover`}><Send size={14} /> {admin ? 'Post to social media' : 'Send for approval'}</button>
                      <button type="button" onClick={save} disabled={blocked} className={`${button} border border-line bg-card hover:bg-hover`}>{chat.postId ? 'Save changes' : 'Save to drafts'}</button>
                    </>
                  )}
                  {post && post.status !== 'published' && <button type="button" onClick={() => remove(post)} disabled={saving || Boolean(pending)} className={`${button} text-danger hover:bg-danger-bg`}><Trash2 size={14} /> Delete</button>}
                </div>
                {!selected.length && <p className="text-xs text-warn">Pick at least one platform below to see how the post will look.</p>}
              </ChatTurn>
            ))}
            {pending && (
              <div className="space-y-6">
                <Ask>{pending.ask}</Ask>
                <Reply><AiActivity lines={pending.activity} running onPlace={(at) => { readingAt.current = at }} /></Reply>
              </div>
            )}
          </div>
          <div className="sticky bottom-0 z-10 bg-page px-4 pb-3 pt-2">
            <div className="mx-auto max-w-3xl">
              {status}
              {composer}
              <p className="mt-2 text-center text-[11px] text-muted">AI can make mistakes. Check the facts before you post.</p>
            </div>
          </div>
        </>
      )}

      {reviewing && (
        <ReviewDialog
          waiting={waiting}
          unclear={unclear}
          user={user}
          onReview={(p) => { setReviewing(false); setOpenId(p.id) }}
          onEdit={(p) => { setReviewing(false); edit(p) }}
          onDelete={remove}
          onClose={() => setReviewing(false)}
        />
      )}
      {open && (
        <PostDialog
          key={open.id}
          post={open}
          linkedin={linkedin}
          onClose={() => setOpenId('')}
          onPublish={async () => {
            // Reloaded after a refusal too, so a post that changed is shown as it is now
            try { await postAction('publish', { id: open.id, updatedAt: open.updatedAt }) } finally {
              const now = (await refresh())?.find((p) => p.id === open.id)
              // Publishing (or a test run) gives the post a new version with the same text
              if (now?.text === open.text) setChat((c) => (c.postId === now.id && c.seen === open.updatedAt ? { ...c, seen: now.updatedAt } : c))
            }
          }}
          onReject={async (note) => { await postAction('reject', { id: open.id, note }); setOpenId(''); await refresh() }}
        />
      )}
    </div>
    </div>
  )
}
