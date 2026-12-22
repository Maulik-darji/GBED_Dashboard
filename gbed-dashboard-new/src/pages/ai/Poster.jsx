import clsx from 'clsx'
import { ExternalLink, Inbox, PanelLeft, Send, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import AddPlatforms from '../../components/poster/AddPlatforms'
import AiActivity from '../../components/poster/AiActivity'
import ChatComposer from '../../components/poster/ChatComposer'
import ChatHistory from '../../components/poster/ChatHistory'
import ChatTurn, { Ask, Reply } from '../../components/poster/ChatTurn'
import PlatformHint from '../../components/poster/PlatformHint'
import PostDialog from '../../components/poster/PostDialog'
import PostPreviews from '../../components/poster/PostPreviews'
import ReviewDialog from '../../components/poster/ReviewDialog'
import { companyById } from '../../config/companies'
import { channelById } from '../../config/platforms'
import { themeById, themes } from '../../data/planner'
import usePageState from '../../hooks/usePageState'
import { aiProviders, writeWithAi } from '../../services/ai'
import { chatContext, chatFacts } from '../../services/chatContext'
import { dropChat, historyKey, keepChat, mergeChats, readChats } from '../../services/chatHistory'
import { loadServerChats, removeServerChat, uploadChat } from '../../services/chatSync'
import { mentionedPlatforms } from '../../services/platformMentions'
import { postLength, X_LIMIT } from '../../services/postLength'
import { draftFrom, packDraft, textFor, withText } from '../../services/posterDraft'
import { loadPosts, postAction } from '../../services/posterPosts'
import { useAuthStore } from '../../store/authStore'
import { useCompanyStore } from '../../store/companyStore'

const tones = ['Professional', 'Friendly', 'Celebratory']
const themeOptions = [{ value: 'none', label: 'No theme' }, ...themes.map((t) => ({ value: t.id, label: t.name }))]
// Admins only (the server sends it to them): Claude's credit left, estimated
const usd = (n) => `$${n.toFixed(2)}`
function creditNote(c) {
  if (!c) return null
  if (c.leftUsd !== null) return { text: `≈ ${usd(c.leftUsd)} left`, title: `About ${usd(c.leftUsd)} of ${usd(c.creditUsd)} Claude credit left: ${usd(c.usedUsd)} used by this site${c.since ? ` since ${c.since}` : ''}. An estimate; the Claude Console shows the real balance.`, low: c.leftUsd < c.creditUsd * 0.1 }
  return { text: `${usd(c.usedUsd)} used`, title: `${usd(c.usedUsd)} spent on Claude by this site. Set CLAUDE_CREDIT_USD to see how much is left.`, low: false }
}

// Character limits per channel, used by the content check. Each platform's own,
// except Facebook's: Meta no longer states one, this is the long-known figure.
const limits = { x: X_LIMIT, instagram: 2200, linkedin: 3000, facebook: 63206, youtube: 5000 }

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

// "AI for understanding our content": quick checks on one platform's text. The
// length always shows, the rest only when there is something to do.
function checkContent(text, channel) {
  const words = text.trim() ? text.trim().split(/\s+/).length : 0
  const hashtags = (text.match(/#\w+/g) || []).length
  const length = postLength(text, channel)
  const fits = length <= limits[channel]
  return [
    { label: 'Length', value: `${length.toLocaleString('en')} / ${limits[channel].toLocaleString('en')} characters`, ok: fits && words >= 15, tip: fits ? 'Aim for at least 15 words.' : 'Too long. Shorten it.' },
    { label: 'Hashtags', value: `${hashtags} hashtag${hashtags === 1 ? '' : 's'}`, ok: hashtags >= 1 && hashtags <= 5, tip: 'Use 1–5 hashtags.' },
    { label: 'Brand mention', value: /patel/i.test(text) ? 'Mentions Patel' : 'No brand mention', ok: /patel/i.test(text), tip: 'Mention Patel Infrastructure once.' },
  ].filter((c) => !c.ok || c.label === 'Length')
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

const aiName = (id) => companyById[id].aiName || companyById[id].name

// The chat on screen. Each turn is a message and its answer:
//   { id, ask, text, channels, versions, medias, draft, note, facts, activity }
//   draft: the answer is a post, with a text per platform (see services/posterDraft.js),
//   else `reply` is the answer to a question, or `note` says what went wrong
// `postId`: the saved post the newest draft belongs to; `seen`: the version of it
// this page knows, so an older copy never overwrites a newer one; `saved`: its text.
// `aim`: platforms chosen for a message that got an answer but no post yet; the
// next message is for them too.
// A turn written by AI also has `plan`, what the message was taken to mean, and
// `missed` when its search failed: "Try again" then knows if it must search.
// `id` and `company` are set with the first turn; the history keeps it under them.
const emptyChat = { id: '', company: '', turns: [], title: '', postId: '', seen: '', saved: '' }
let seq = 0
const turnOf = (turn) => ({ id: `${Date.now()}-${seq++}`, ask: '', text: '', draft: true, ...turn })
const HISTORY_OPEN = 'gbed-poster-history-open'
const noAdding = { ids: [], busy: false, error: '' }
const lastDraft = (turns) => turns.findLast((t) => t.draft)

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
  // Which AI writes: 'groq' or 'claude'; '' = the server's default
  const [aiPick, setAiPick] = usePageState('poster.ai', '', (v) => ['', 'groq', 'claude'].includes(v))
  const [aiChoices, setAiChoices] = useState(null) // { default, providers: [{ id, name, ready }] }
  const loadAi = useCallback(() => aiProviders().then(setAiChoices).catch(() => {}), [])
  useEffect(() => { loadAi() }, [loadAi])
  const readyAi = aiChoices?.providers.filter((p) => p.ready).map((p) => p.id) || []
  const ai = readyAi.includes(aiPick) ? aiPick : aiChoices?.default || ''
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
  const [adding, setAdding] = useState(noAdding) // platforms picked after the post was written
  const [hint, setHint] = useState(null) // { ask, before, replace, named }: a message that names a platform not selected, held until they choose
  const chosen = useRef(null) // the last choice made there, so trying again does not ask again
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
  const keep = () => {
    if (!chat.id || !chat.turns.length) return
    const list = keepChat(email, chat, { theme, tone, selected })
    setHistory(list)
    const entry = list.find((e) => e.id === chat.id)
    if (entry) uploadChat(entry)
  }
  // Chats from the server (every device, the last 30 days), merged with this browser's
  useEffect(() => {
    if (!email) return undefined
    let live = true
    loadServerChats().then((server) => {
      if (!live) return
      const { list, upload } = mergeChats(email, server)
      setHistory(list)
      upload.forEach(uploadChat)
    }).catch(() => {}) // offline or not set up: this browser's copy is shown
    return () => { live = false }
  }, [email])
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
  // The platforms it was written for. The text of the others is only written when asked for.
  const made = draft?.channels || selected
  const written = Boolean(draft) && (made.length ? made.some((c) => textFor(draft, c).trim()) : Boolean(draft.text.trim()))
  // The buttons under the box only pick platforms for the next message; a post that
  // is written keeps all of its own, on screen and when it is saved
  const picked = written ? made : selected
  const aimed = chat.aim?.length ? chat.aim : selected
  const busy = Boolean(pending) || adding.busy
  // Claude's credit left changes with each post: read it again once writing stops
  const wasBusy = useRef(false)
  useEffect(() => {
    if (wasBusy.current && !busy && ai === 'claude') loadAi()
    wasBusy.current = busy
  }, [busy]) // eslint-disable-line react-hooks/exhaustive-deps
  const post = chat.postId ? posts.find((p) => p.id === chat.postId) : null
  // Sent or published: it can't be changed here any more. Admins may still change a waiting one.
  // Deleted on LinkedIn: its text is free again, and is saved as a new post
  const removed = Boolean(post?.removed)
  const locked = Boolean(post) && !removed && !(['draft', 'rejected'].includes(post.status) || (admin && post.status === 'pending'))
  const gone = removed || (Boolean(chat.postId) && loaded && !post) // or not in the list any more

  const reset = () => {
    run.current += 1
    setPending(null)
    setAdding(noAdding)
    setHint(null)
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
    removeServerChat(entry.id)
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

  // AI writes it when a key is set on the server; otherwise the template. Every
  // picked platform gets its own text. `before`: the turns it follows; with a
  // draft among them, the message is a change to that draft.
  // `replace`: an edited message; once answered, it takes the place of what came after.
  // `wanted`: the platforms chosen for this message, when not the selected ones.
  // `again`: the answer they want another version of, from the facts it was written with.
  const send = async (ask, before = chat.turns, replace = false, wanted = null, again = null) => {
    const from = replace ? before.length : undefined
    const base = lastDraft(before)
    // Another version of an answer is for the platforms that answer was for
    const targets = wanted || again?.channels || [aimed, picked].find((l) => l.length) || ['linkedin']
    const textsOf = (ids) => Object.fromEntries(ids.filter((c) => base && (!base.channels || base.channels.includes(c))).map((c) => [c, textFor(base, c).trim()]).filter(([, t]) => t))
    let versions = textsOf(targets)
    // Only for platforms it has no text for yet: AI still needs to see the post so far
    if (base && !Object.keys(versions).length) versions = textsOf(base.channels || selected)
    const previous = Object.keys(versions).length > 0
    const id = ++run.current
    const started = Date.now()
    const activity = []
    readingAt.current = null
    scrolledUp.current = false
    setAdding(noAdding)
    setHint(null)
    if (wanted && !written) setSelected(wanted)
    setPending({ ask, activity: [], from, targets })
    setMessage({ text: '', error: false })
    toBottom()
    const log = (line) => {
      if (run.current !== id) return
      activity.push({ kind: line.kind, text: line.text, at: (Date.now() - started) / 1000 })
      setPending({ ask, activity: [...activity], from, targets })
      if (readingAt.current === null && !scrolledUp.current) toBottom()
    }
    const facts = again ? again.facts || (again.usedFacts ? chatFacts(before) : '') : chatFacts(before)
    const history = chatContext(before)
    let turn
    try {
      const result = await writeWithAi({
        topic: ask, theme: themeById[theme]?.name, tone, company: aiName(post?.company || company), channels: targets, ...(history && { history }),
        research, ...(ai && { ai }), ...(previous && { versions }), ...(facts && { facts }),
        ...(again && { again: { ...(again.plan || { action: 'new', subject: ask }), text: textFor(again, again.channels?.[0]) } }),
      }, log)
      const answered = targets.some((c) => result.drafts[c]?.text)
      if (!answered && !result.reply) throw new Error('AI gave an empty answer. Try again.')
      log({ kind: 'step', text: 'Done' })
      turn = !answered ? { draft: false, reply: result.reply } : {
        // A new post starts empty; after a change, what AI left alone stays
        ...(result.fresh ? draftFrom(result, targets) : draftFrom(result, targets, versions, base?.medias)), fresh: result.fresh, facts: result.searched || again?.facts ? result.facts : '',
        plan: result.plan, usedFacts: Boolean(result.facts), missed: Boolean(result.researchNote),
        note: result.researchNote || `Written by AI (${result.model})${result.searched ? ' after searching the web' : ''}. Check the facts before you use it.`,
      }
    } catch (err) {
      log({ kind: 'step', text: `Stopped: ${err.message}` })
      // The template only stands in when there is no AI, and never replaces a draft
      turn = err.status === 503 && !previous
        ? { text: makeDraft({ topic: ask, theme, tone }), channels: targets, note: 'AI is not set up yet, so a simple template was used.' }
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
    const aiming = wanted || chat.aim
    if (aiming && turn.draft !== false) setSelected(turn.channels)
    setChat((c) => ({
      ...c,
      aim: turn.draft === false && aiming ? targets : null,
      title: ((replace && !previous) || turn.fresh ? '' : c.title) || (turn.draft === false ? '' : ask.slice(0, 120)),
      turns: [...(replace ? before : c.turns), turnOf({ ask, activity, ...turn, readingAt: place })],
      // A new post, or a new text after one that was sent or published, is saved on its own
      ...((locked || gone || turn.fresh) && turn.draft !== false && { postId: '', seen: '', saved: '' }),
    }))
    if (follow) toBottom()
  }
  // Sends a message, unless it names a platform that is not selected: then that is asked first
  const request = (ask, before = chat.turns, replace = false, again = null) => {
    const named = mentionedPlatforms(ask)
    if (again?.channels || named.every((c) => aimed.includes(c))) return sendNow(ask, before, replace, null, again)
    if (chosen.current?.ask === ask && chosen.current.picked === aimed.join()) return sendNow(ask, before, replace, chosen.current.targets, again)
    setAdding(noAdding)
    setMessage({ text: '', error: false })
    setHint({ ask, before, replace, named, again })
  }
  const sendNow = (ask, ...rest) => {
    setInput((v) => (v.trim() === ask ? '' : v))
    send(ask, ...rest)
  }
  const choose = (targets) => {
    chosen.current = { ask: hint.ask, picked: aimed.join(), targets }
    sendNow(hint.ask, hint.before, hint.replace, targets, hint.again)
  }
  const closeHint = () => {
    if (hint.replace) setInput((v) => v || hint.ask) // an edited message: its new wording is not lost
    setHint(null)
  }
  const stop = () => {
    run.current += 1
    if (pending && pending.from === undefined) setInput((v) => v || pending.ask)
    setPending(null)
    setAdding(noAdding)
  }

  // Changes the newest draft: `change` gets it and returns it changed
  const changeDraft = (change) => setChat((c) => {
    const at = lastDraft(c.turns)?.id
    return { ...c, turns: c.turns.map((t) => (t.id === at ? change(t) : t)) }
  })
  const setText = (value) => changeDraft((t) => ({ ...t, text: value }))

  // Picks platforms for the next message. One the post on screen was not written for
  // can be added to that post too, but only once the person says so (AddPlatforms).
  const toggleChannel = (id) => {
    setHint(null)
    const flip = (list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id])
    if (chat.aim?.length) return setChat((c) => ({ ...c, aim: flip(c.aim) }))
    if (written && !made.includes(id)) setAdding((a) => ({ ...noAdding, ids: selected.includes(id) ? a.ids.filter((x) => x !== id) : [...a.ids, id] }))
    if (written && !draft.channels) changeDraft((t) => ({ ...t, channels: made }))
    setSelected(flip)
  }
  const dropFromDraft = (id) => {
    if (!window.confirm(`Remove the ${channelById[id].name} version from this post? Its text is deleted.`)) return
    const without = (o) => Object.fromEntries(Object.entries(o || {}).filter(([c]) => c !== id))
    changeDraft((t) => ({ ...t, channels: made.filter((c) => c !== id), versions: without(t.versions), medias: without(t.medias) }))
    setSelected((list) => list.filter((c) => c !== id))
  }
  const addToDraft = (extra) => {
    setAdding(noAdding)
    setSelected((list) => [...new Set([...list, ...extra.channels])])
    if (locked) {
      // The post itself is already sent: this is a new one, for the new platforms only
      setChat((c) => ({ ...c, turns: [...c.turns, turnOf(extra)], postId: '', seen: '', saved: '' }))
      return toBottom()
    }
    changeDraft((t) => ({ ...t, channels: [...new Set([...made, ...extra.channels])], versions: { ...t.versions, ...extra.versions }, medias: { ...t.medias, ...extra.medias } }))
  }
  const generateFor = async (ids) => {
    const id = ++run.current
    setAdding({ ids, busy: true, error: '' })
    try {
      const from = made
      const result = await writeWithAi({
        topic: `Write this post for ${ids.map((c) => channelById[c].name).join(' and ')} too`, adapt: true, channels: ids,
        theme: themeById[theme]?.name, tone, company: aiName(post?.company || company), ...(ai && { ai }),
        versions: from.length ? Object.fromEntries(from.map((c) => [c, textFor(draft, c)])) : { linkedin: draft.text },
        facts: chatFacts(chat.turns),
      })
      if (run.current !== id) return
      const extra = draftFrom(result, ids)
      if (!extra.channels.length) throw new Error('AI gave an empty answer. Try again.')
      addToDraft({ ...extra, note: `Written by AI (${result.model}). Check the facts before you use it.` })
      const missing = ids.filter((c) => !extra.channels.includes(c))
      if (missing.length) setAdding({ ids: missing, busy: false, error: 'AI wrote nothing for this one. Try again.' })
    } catch (err) {
      if (run.current === id) setAdding({ ids, busy: false, error: err.message })
    }
  }
  const copyTextTo = (ids) => {
    const text = textFor(draft, made[0])
    addToDraft({ text, channels: ids, versions: Object.fromEntries(ids.map((c) => [c, text])) })
  }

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
    const packed = packDraft(draft, picked)
    const send = (id) => postAction(action, {
        id, updatedAt: id ? chat.seen : undefined,
        title: chat.title || packed.text.trim().split('\n')[0].slice(0, 120), theme, company: post?.company || company, ...packed,
      })
    try {
      const { post: saved } = await send((!removed && chat.postId) || undefined).catch(async (err) => {
        // Published meanwhile: another text is a new post, the same one must not go out twice
        if (err.status !== 409 || !/already published/i.test(err.message)) throw err
        if (packed.text.trim() === chat.saved.trim()) {
          await refresh() // shows it as published, with what can be done
          throw new Error('This post is already published. If you deleted it on LinkedIn, say so under the post.', { cause: err })
        }
        return send()
      })
      setChat((c) => ({ ...c, postId: saved.id, seen: saved.updatedAt, saved: packed.text }))
      return saved
    } catch (err) {
      if (err.status !== 404 || !chat.postId) throw err
      setChat((c) => ({ ...c, postId: '', seen: '', saved: '' }))
      throw new Error(`${err.message} Save again to keep your text as a new post.`, { cause: err })
    }
  }
  const save = () => act(() => store('save'), 'Saved. Your drafts are in the Content calendar.')
  // LinkedIn does not tell us when a post is deleted there, so a person does
  const markRemoved = (live) => {
    if (!window.confirm(live
      ? 'Delete this post from LinkedIn now? Its likes and comments go too. This cannot be undone.'
      : 'Did you already delete this post on LinkedIn? It is then taken off the Content calendar, and you can post the text again.')) return
    act(() => postAction('removed', { id: post.id, live }), live ? 'Deleted from LinkedIn.' : 'Noted. You can change the text and post it again.')
  }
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
    setChat({ ...emptyChat, turns: [turnOf({ text: p.text, channels: p.channels, versions: p.versions, note: 'Your saved post. Edit it, or tell me what to change.' })], title: p.title, postId: p.id, seen: p.updatedAt, saved: p.text })
  }
  const remove = (p) => {
    if (!window.confirm(`Delete “${p.title}”? This cannot be undone.`)) return
    act(async () => {
      await postAction('delete', { id: p.id })
      if (p.id === chat.postId) reset()
    }, 'Deleted.')
  }

  // Links that open this page, each used once:
  //   state.fresh   "Add another post" / "Create post" starts a new chat
  //   ?post=…       a draft picked in the Content calendar opens
  const used = useRef(null)
  const wanted = new URLSearchParams(location.search).get('post')
  useEffect(() => {
    const { fresh } = location.state || {}
    if ((!fresh && !wanted) || (wanted && !loaded) || used.current === location.key) return
    used.current = location.key
    if (wanted) {
      const found = posts.find((p) => p.id === wanted)
      if (found && !['published', 'publishing'].includes(found.status)) edit(found)
      else setMessage({ text: 'That post can no longer be edited.', error: true })
    } else {
      newChat()
    }
    navigate(location.pathname, { replace: true, state: null })
  }, [location, wanted, loaded]) // eslint-disable-line react-hooks/exhaustive-deps

  const started = chat.turns.length > 0 || pending
  const blocked = saving || busy || !picked.length || !picked.every((c) => textFor(draft, c).trim())
  const button = 'flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition disabled:opacity-40'
  const needsYou = waiting.length + unclear.length

  const composer = (
    <>
    {hint && !busy && <PlatformHint named={hint.named} picked={aimed} onChoose={choose} onClose={closeHint} />}
    <ChatComposer
      value={input}
      onChange={(v) => { setInput(v); setHint((h) => (h?.replace ? h : null)) }}
      onSend={() => request(input.trim())}
      onStop={stop}
      writing={busy}
      placeholder={written ? 'Ask for a change, e.g. make it shorter' : 'What should the post be about?'}
      tone={{ value: tone, options: tones.map((t) => ({ value: t, label: t })), onChange: setTone }}
      theme={{ value: theme, options: themeOptions, onChange: setTheme }}
      picked={pending?.targets || aimed}
      onToggleChannel={toggleChannel}
      search={{ on: research, onChange: setResearch }}
      ai={aiChoices?.default ? {
        value: ai,
        options: aiChoices.providers.map((p) => ({ value: p.id, label: p.ready ? p.name : `${p.name} (not set up)`, disabled: !p.ready })),
        onChange: setAiPick,
        note: ai === 'claude' ? creditNote(aiChoices.claudeCredit) : null,
      } : null}
    />
    </>
  )
  const look = { name: companyById[post?.company || company].brand, linkedin }
  const status = message.text && <p role={message.error ? 'alert' : 'status'} className={clsx('mb-2 text-center text-sm font-semibold', message.error ? 'text-danger' : 'text-good')}>{message.text}</p>

  return (
    <div className="flex">
    <ChatHistory
      docked={docked}
      drawer={drawer}
      chats={history.filter((e) => e.company === company)}
      currentId={chat.id}
      busy={busy || saving}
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
        <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-4 pb-24">
          <h2 className="mb-7 text-center text-[1.75rem] font-semibold tracking-tight">What should we post today?</h2>
          {status}
          {composer}
        </div>
      ) : (
        <>
          <div className="mx-auto w-full max-w-4xl flex-1 space-y-10 px-4 pb-8 pt-4">
            {chat.turns.slice(0, pending?.from).map((t, i) => (
              <ChatTurn
                key={t.id}
                turn={t}
                latest={t === draft}
                last={i === chat.turns.length - 1}
                onEditAsk={(ask) => request(ask, chat.turns.slice(0, i), true)}
                busy={busy || saving}
                preview={t === draft
                  ? written && picked.length > 0 && <PostPreviews draft={t} picked={picked} check={checkContent} onEdit={locked || busy ? undefined : (id, value) => changeDraft((d) => withText(d, id, value))} onRemove={locked || busy || saving || made.length < 2 ? undefined : dropFromDraft} {...look} />
                  : t.versions && t.channels?.length > 0 && <PostPreviews draft={t} picked={t.channels} {...look} />}
                onEdit={locked || busy ? undefined : setText}
                onRetry={t.ask && i === chat.turns.length - 1 ? () => request(t.ask, chat.turns.slice(0, i), false, t.draft && !t.missed && (t.plan || t.facts) ? t : null) : undefined}
                onUse={() => { if (t.channels) setSelected(t.channels); setAdding(noAdding); setChat((c) => ({ ...c, turns: [...c.turns, turnOf({ text: t.text, channels: t.channels, versions: t.versions, medias: t.medias, media: t.media, note: 'Back to this earlier version.' })] })); toBottom() }}
              >
                {post?.status === 'rejected' && post.note && <p className="text-sm font-semibold text-danger">Admin: {post.note}</p>}
                {removed && <p className="text-sm font-semibold text-muted">This post was deleted from LinkedIn. You can change it and post it again.</p>}
                {locked && <p className="text-sm font-semibold text-muted">{{ pending: 'Waiting for an admin to approve it.', published: 'Published on LinkedIn.' }[post.status] || 'Being posted. Check LinkedIn before you post it again.'}</p>}
                <div className="flex flex-wrap items-center gap-2">
                  {!locked && (
                    <>
                      <button type="button" onClick={admin ? postNow : submit} disabled={blocked} className={`${button} bg-brand text-on-brand hover:bg-brand-hover`}><Send size={14} /> {admin ? 'Post to social media' : 'Send for approval'}</button>
                      <button type="button" onClick={save} disabled={blocked} className={`${button} border border-line bg-card hover:bg-hover`}>{chat.postId && !removed ? 'Save changes' : 'Save to drafts'}</button>
                    </>
                  )}
                  {locked && post.status === 'published' && (
                    <>
                      {post.url && <a href={post.url} target="_blank" rel="noopener noreferrer" className={`${button} border border-line bg-card hover:bg-hover`}><ExternalLink size={14} /> View on LinkedIn</a>}
                      <button type="button" onClick={() => markRemoved(false)} disabled={saving || busy} className={`${button} border border-line bg-card hover:bg-hover`}>I deleted it on LinkedIn</button>
                      {admin && linkedin.ready && !linkedin.testRun && <button type="button" onClick={() => markRemoved(true)} disabled={saving || busy} className={`${button} text-danger hover:bg-danger-bg`}><Trash2 size={14} /> Delete from LinkedIn</button>}
                    </>
                  )}
                  {post && post.status !== 'published' && <button type="button" onClick={() => remove(post)} disabled={saving || busy} className={`${button} text-danger hover:bg-danger-bg`}><Trash2 size={14} /> Delete</button>}
                </div>
                {!picked.length && <p className="text-xs text-warn">Pick at least one platform below to see how the post will look.</p>}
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
            <div className="mx-auto max-w-4xl">
              {status}
              {adding.ids.length > 0 && (
                <AddPlatforms ids={adding.ids} made={made} busy={adding.busy} error={adding.error}
                  onGenerate={() => generateFor(adding.ids)} onSame={() => copyTextTo(adding.ids)} onCancel={() => setAdding(noAdding)} />
              )}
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
          name={companyById[open.company || company].brand}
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
