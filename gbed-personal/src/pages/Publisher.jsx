import { AlertTriangle, Loader2, Play, ShieldCheck } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import Composer from '../components/publisher/Composer'
import Connections from '../components/publisher/Connections'
import Queue from '../components/publisher/Queue'
import PageHeader from '../components/ui/PageHeader'
import { getAccounts, getPosts, runScheduler } from '../services/social'
import { useAuthStore } from '../store/authStore'

// Auto-post (personal copy only): write a post (or let the AI write it), send
// it for approval or schedule it, and watch it really go out to your own
// accounts. Every step is recorded so you can show what happened, and when.
export default function Publisher() {
  const user = useAuthStore((s) => s.user)
  const isAdmin = user?.role === 'admin'
  const location = useLocation()
  const navigate = useNavigate()
  const [info, setInfo] = useState(null)
  const [posts, setPosts] = useState([])
  const [error, setError] = useState('')
  const [linkedinError, setLinkedinError] = useState('') // how connecting went; stays until the next try
  const [accountsError, setAccountsError] = useState('')
  const [start, openWith] = useState(null) // what the composer opens with (edit, or a draft from AI Poster)
  const [toast, setToast] = useState('')
  const [running, setRunning] = useState(false)

  const [form, setForm] = useState(0) // a new number gives an empty (or newly filled) composer
  const typed = useRef(false)
  const setStart = useCallback((s) => { openWith(s); setForm((n) => n + 1) }, [])
  const changes = useRef(0)

  const load = useCallback(async () => {
    const before = changes.current
    try {
      const list = await getPosts()
      // A list asked for before a save doesn't have it yet: skip it
      if (before === changes.current) setPosts(list)
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }, [])

  const loadAccounts = useCallback(() => getAccounts().then((d) => { setInfo(d); setAccountsError('') }).catch((err) => setAccountsError(err.message)), [])

  useEffect(() => {
    loadAccounts()
    load()
    const t = setInterval(load, 10000) // the scheduler works on the server; show its results
    return () => clearInterval(t)
  }, [load, loadAccounts])

  // A draft sent here from AI Poster fills the composer once
  useEffect(() => {
    const draft = location.state?.draft
    if (!draft) return
    setStart({ topic: draft.topic || '', post: { title: draft.title || '', text: draft.text || '', channels: draft.channels?.length ? draft.channels : ['linkedin'], dryRun: true } })
    navigate(location.pathname, { replace: true, state: null })
  }, [location.state, location.pathname, navigate, setStart])

  const flash = (msg) => {
    setToast(msg)
    setTimeout(() => setToast(''), 4000)
  }

  // Back from LinkedIn's "Allow" page: say how it went, once
  useEffect(() => {
    const result = new URLSearchParams(location.search).get('linkedin')
    if (!result) return
    const msg = {
      connected: 'LinkedIn connected. Posts can now go to your profile.',
      cancelled: 'LinkedIn connection cancelled.',
      expired: 'The LinkedIn sign-in took too long or was started in another browser. Press Connect LinkedIn again.',
      'not-allowed': 'Only admins can connect LinkedIn.',
      'not-set-up': 'Put the LinkedIn app’s Client ID and Secret in .env.local first (see .env.example).',
    }[result] || 'LinkedIn did not connect. Check the app’s redirect URL and products, then try again (details are in the server log).'
    // Shown after this render, so the page never flashes twice
    queueMicrotask(() => (result === 'connected' ? flash(msg) : setLinkedinError(msg)))
    navigate(location.pathname, { replace: true, state: location.state })
  }, [location.search, location.pathname, location.state, navigate])

  const saved = (post, how) => {
    changes.current++
    setPosts((list) => [post, ...list.filter((p) => p.id !== post.id)])
    if (how === 'updated') setStart(null)
    flash({
      draft: 'Saved as a draft.',
      submit: 'Sent for approval.',
      schedule: 'Scheduled. It goes out on its own at that time while the dashboard server runs.',
      now: post.status === 'tested' ? 'Test run passed: see “Test runs”.' : post.status === 'published' ? 'Posted! Open the links in “Posted”.' : `Finished: ${post.status}. See the details below.`,
      updated: 'Changes saved.',
    }[how] || 'Saved.')
  }

  const changed = (post) => {
    changes.current++
    if (post?.deleted) setPosts((list) => list.filter((p) => p.id !== post.id))
    else if (post) setPosts((list) => list.map((p) => (p.id === post.id ? post : p)))
  }

  const runNow = async () => {
    setRunning(true)
    try {
      const r = await runScheduler()
      flash(r.ran ? `Scheduler ran ${r.ran} post${r.ran === 1 ? '' : 's'}.` : 'Nothing was due.')
      load()
    } catch (err) {
      flash(err.message)
    } finally {
      setRunning(false)
    }
  }

  const platforms = info?.platforms || []
  const connected = platforms.filter((p) => p.ready).length

  return (
    <>
      <PageHeader
        title="Auto-post ·"
        strong="Live test"
        subtitle="Write, approve and schedule posts that really go out to your own accounts, with a record of every step."
        action={isAdmin && (
          <button type="button" onClick={runNow} disabled={running} className="flex items-center gap-1.5 rounded-ui border border-line px-3 py-2 text-sm font-bold hover:bg-hover disabled:opacity-50">
            {running ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />} Run scheduler now
          </button>
        )}
      />

      <div className="space-y-5 p-4 md:p-6">
        <div className="flex items-start gap-2 rounded-ui border border-brand/30 bg-brand/10 px-3 py-2 text-xs">
          <ShieldCheck size={14} className="mt-px shrink-0 text-brand" />
          <span>
            Personal test copy. Posts go only to the accounts in your <span className="font-mono">.env.local</span> ({connected} of {platforms.length || 5} connected).
            {info?.scheduler?.enabled ? ` The scheduler checks every ${info.scheduler.seconds} seconds while npm run dev is running.` : ' The scheduler is switched off (SCHEDULER_ENABLED=false).'}
            {' '}{info?.ai ? `AI writing is on (${info.aiProvider === 'groq' ? 'Groq' : 'Claude'}).` : 'AI writing is off until GROQ_API_KEY is set.'}
          </span>
        </div>
        {info?.dryRunEverywhere && (
          <div className="flex items-start gap-2 rounded-ui border border-info/30 bg-info/10 px-3 py-2 text-xs text-info">
            <AlertTriangle size={14} className="mt-px shrink-0" /> PUBLISH_DRY_RUN=true: every post is a test run, nothing is really posted.
          </div>
        )}
        {error && <p role="alert" className="rounded-ui bg-danger-bg px-3 py-2 text-sm text-danger">{error}</p>}
        {linkedinError && <p role="alert" className="rounded-ui bg-danger-bg px-3 py-2 text-sm text-danger">{linkedinError}</p>}
        {toast && <p role="status" className="rounded-ui bg-good/10 px-3 py-2 text-sm font-semibold text-good">{toast}</p>}

        <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          {info ? (
            <Composer key={form} typedRef={typed} platforms={platforms} isAdmin={isAdmin} aiReady={info.ai} start={start} onSaved={saved} onCancelEdit={() => setStart(null)} />
          ) : (
            <div className="flex min-h-[200px] flex-col items-center justify-center gap-3 text-sm">
              {accountsError ? (
                <>
                  <p role="alert" className="text-danger">{accountsError}</p>
                  <button type="button" onClick={loadAccounts} className="rounded-ui border border-line px-3 py-2 font-bold hover:bg-hover">Try again</button>
                </>
              ) : <Loader2 className="animate-spin text-muted" />}
            </div>
          )}
          <Connections platforms={platforms} isAdmin={isAdmin} onChanged={loadAccounts} />
        </div>

        <Queue
          posts={posts}
          platforms={platforms}
          isAdmin={isAdmin}
          me={user?.email}
          onChanged={changed}
          onEdit={(p) => {
            if (typed.current && !window.confirm('Replace the text you are writing with this post?')) return
            setStart({ id: p.id, post: p })
            window.scrollTo({ top: 0, behavior: 'smooth' })
          }}
        />
      </div>
    </>
  )
}
