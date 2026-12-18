import { AlertCircle, ExternalLink, Loader2, Zap } from 'lucide-react'
import { useEffect, useState } from 'react'
import { channelById } from '../../config/platforms'
import { loadTargets, postNow } from '../../services/postNow'
import { useApprovalStore } from '../../store/approvalStore'
import { useAuthStore } from '../../store/authStore'
import BrandLogo from '../ui/BrandLogo'
import { Card, CardHeader } from '../ui/Card'
import Modal from '../ui/Modal'

// Admin only: post a scheduled post now instead of waiting for its time. The
// caption on a planned post is a sample, so the real text is written here.
export default function PostNowDialog({ post, onClose }) {
  const user = useAuthStore((s) => s.user)
  const posted = useApprovalStore((s) => s.posted)
  const [info, setInfo] = useState(null) // { testRun, targets }
  const [text, setText] = useState('')
  const [picked, setPicked] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState('') // set once it must not be sent again from here

  useEffect(() => {
    let open = true
    loadTargets()
      .then((d) => {
        if (!open) return
        setInfo(d)
        setPicked(post.channels.filter((c) => d.targets[c]?.ready))
      })
      .catch((err) => open && setError(err.message))
    return () => { open = false }
  }, [post.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const ready = post.channels.filter((c) => info?.targets[c]?.ready)
  const names = picked.map((c) => channelById[c].name).join(', ')
  const close = () => !busy && onClose()

  const send = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const result = await postNow(post, { text: text.trim(), channels: picked })
      if (result.testRun) {
        setDone('Test run passed. Nothing was posted, so this post stays scheduled.')
        setBusy(false)
        return
      }
      posted(post, user, { text: text.trim(), channels: result.live, failed: result.failed })
      onClose()
    } catch (err) {
      setError(err.message)
      if (err.sent) setDone('It is kept in Auto-post, where you can check it and try again.')
      setBusy(false)
    }
  }

  return (
    <Modal title="Post now" onClose={close}>
      <form onSubmit={send} className="space-y-4 p-6">
        <p className="text-sm text-muted">“{post.title}” goes out straight away instead of at its scheduled time.</p>

        {!info && !error && <p className="flex items-center gap-2 text-sm text-muted"><Loader2 size={15} className="animate-spin" /> Checking the connected accounts…</p>}
        {info && (
          <fieldset className="space-y-2">
            <legend className="mb-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-muted">Post to</legend>
            {post.channels.map((c) => {
              const t = info.targets[c]
              return (
                <label key={c} className={`flex items-center gap-2.5 rounded-ui border border-line px-3 py-2 text-sm ${t?.ready ? 'cursor-pointer' : 'opacity-60'}`}>
                  <input type="checkbox" className="accent-brand" disabled={!t?.ready || busy || Boolean(done)} checked={picked.includes(c)}
                    onChange={() => setPicked((l) => (l.includes(c) ? l.filter((x) => x !== c) : [...l, c]))} />
                  <BrandLogo id={c} size={16} title={channelById[c].name} />
                  <span className="font-semibold">{channelById[c].name}</span>
                  <span className="ml-auto text-xs text-muted">{t?.ready ? t.account : 'Not connected'}</span>
                </label>
              )
            })}
            {!ready.length && <p className="text-xs text-warn">None of this post’s platforms are connected for direct posting yet.</p>}
          </fieldset>
        )}

        {ready.length > 0 && (
          <div>
            <label className="block">
              <span className="mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-wider text-muted">Post text</span>
              <textarea autoFocus required value={text} onChange={(e) => setText(e.target.value)} rows={6} maxLength={5000} disabled={busy || Boolean(done)}
                placeholder="Write exactly what should appear in the post"
                className="w-full rounded-ui border border-line bg-page px-3 py-2 text-sm outline-none focus:border-brand" />
            </label>
            {!text && (
              <button type="button" onClick={() => setText(post.caption)} className="mt-1 text-xs font-bold text-brand hover:underline">Start from the sample caption</button>
            )}
            <p className="mt-1 text-xs text-muted">Text only: the picture on this page is a placeholder and is not sent.</p>
          </div>
        )}

        {error && <p role="alert" className="flex items-start gap-2 rounded-ui bg-danger-bg px-3 py-2 text-sm text-danger"><AlertCircle size={15} className="mt-0.5 shrink-0" /> {error}</p>}
        {done && <p role="status" className="text-sm font-semibold">{done}</p>}
        {info && ready.length > 0 && !done && (
          <p className="text-xs text-muted">
            {info.testRun ? 'Test mode is on: nothing will really be posted.' : names ? `This goes live publicly on ${names} at once. It can’t be undone from here.` : 'Pick at least one platform.'}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={close} disabled={busy} className="rounded-ui border border-line px-4 py-2 text-sm font-semibold disabled:opacity-50">{done ? 'Close' : 'Cancel'}</button>
          {!done && (
            <button type="submit" disabled={busy || !picked.length || !text.trim()} className="flex items-center gap-1.5 rounded-ui bg-brand px-4 py-2 text-sm font-bold text-on-brand hover:bg-brand-hover disabled:opacity-40">
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Zap size={15} />} {busy ? 'Posting…' : info?.testRun ? 'Test now' : 'Post now'}
            </button>
          )}
        </div>
      </form>
    </Modal>
  )
}

// On the page of a post that was sent with "Post now": where it is live
export function LivePanel({ live }) {
  return (
    <Card>
      <CardHeader title="Posted" />
      <ul className="space-y-2">
        {live.channels.map((c) => (
          <li key={c.id} className="flex items-center gap-2.5 text-sm">
            <BrandLogo id={c.id} size={16} title={channelById[c.id].name} />
            <span className="font-semibold">{channelById[c.id].name}</span>
            {c.url && <a href={c.url} target="_blank" rel="noopener noreferrer" className="ml-auto flex items-center gap-1 font-bold text-brand hover:underline">View post <ExternalLink size={13} /></a>}
          </li>
        ))}
      </ul>
      {live.failed?.map((f) => <p key={f.id} className="mt-3 text-sm text-danger">{channelById[f.id].name} did not work: {f.error} You can retry it in Auto-post.</p>)}
      <p className="mt-4 text-xs text-muted">Real engagement numbers appear once the account’s statistics are connected.</p>
    </Card>
  )
}
