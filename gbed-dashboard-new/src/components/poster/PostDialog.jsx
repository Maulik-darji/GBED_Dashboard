import clsx from 'clsx'
import { Check, Copy, ExternalLink, Loader2, Send } from 'lucide-react'
import { useState } from 'react'
import { channels } from '../../config/platforms'
import { textFor } from '../../services/posterDraft'
import BrandLogo from '../ui/BrandLogo'
import Modal from '../ui/Modal'
import { PlatformPreview } from './PostPreviews'

// Where to paste a post on the platforms we cannot post to directly yet
const composeUrl = {
  instagram: () => 'https://www.instagram.com/',
  facebook: () => 'https://www.facebook.com/',
  x: (text) => `https://x.com/intent/post?text=${encodeURIComponent(text)}`,
  youtube: () => 'https://studio.youtube.com/',
}

// What to do after the platform opens, when pasting the text is not enough
const pasteHint = {
  instagram: 'Copies the text and opens Instagram. Add your photo or video there.',
  youtube: 'Copies the text and opens YouTube Studio. Add your video there.',
  x: 'Opens X with the text filled in.',
}

// Admin only: read the post once more, then publish it. The platforms stand side
// by side, each with its own text in full and its own button below it. A long text
// scrolls inside its card, so the buttons stay in sight and in line.
export default function PostDialog({ post, name, linkedin, onPublish, onReject, onClose }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [copied, setCopied] = useState('')
  const published = post.status === 'published'
  const shown = channels.filter((c) => post.channels.includes(c.id))

  const run = async (task) => {
    setBusy(true)
    setError('')
    try {
      await task()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const copyAndOpen = (id) => {
    setError('')
    // Said only once it is true; the page opens at once, or the browser would block it
    const copying = navigator.clipboard?.writeText(textFor(post, id)) ?? Promise.reject(new Error('no clipboard'))
    copying.then(() => setCopied(id), () => setError('The text could not be copied. Select it in the preview and copy it by hand.'))
    window.open(composeUrl[id](textFor(post, id)), '_blank', 'noopener,noreferrer')
  }

  const toLinkedIn = published ? (
    <p className="my-auto flex flex-wrap items-center gap-2 text-sm font-semibold text-good">
      <Check size={15} /> {post.testRun ? 'Test run: nothing was sent to LinkedIn.' : 'Posted to LinkedIn.'}
      {post.url && <a href={post.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-brand hover:underline">View <ExternalLink size={13} /></a>}
    </p>
  ) : linkedin.ready || linkedin.testRun ? (
    <>
      <p className="text-xs text-muted">
        {linkedin.testRun ? 'Test mode: nothing will be sent.' : <>Goes live at once, publicly, on <span className="font-semibold text-text">{linkedin.account || 'the connected account'}</span></>}
      </p>
      <button type="button" disabled={busy} onClick={() => run(onPublish)}
        className="flex w-full items-center justify-center gap-2 rounded-ui bg-brand px-4 py-2 text-sm font-bold text-on-brand hover:bg-brand-hover disabled:opacity-60">
        {busy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} Post to LinkedIn now
      </button>
    </>
  ) : (
    <p className="my-auto text-xs text-warn">LinkedIn is not connected yet.</p>
  )

  return (
    <Modal title="Post to social media" onClose={onClose} width={['max-w-md', 'max-w-[742px]', 'max-w-[1094px]'][shown.length - 1] || 'max-w-[1180px]'}>
      <div className="space-y-4 px-6 py-4">
        {post.status === 'pending' && <p className="text-xs text-muted">Sent for approval by <span className="font-semibold text-text">{post.ownerName}</span></p>}
        {(post.sources?.length > 0 || post.mediaIdea) && (
          <div className="space-y-2 rounded-ui border border-line bg-page p-3 text-xs">
            {post.mediaIdea && <p className="break-words"><span className="font-bold">Photo or video idea:</span> {post.mediaIdea}</p>}
            {post.sources?.length > 0 && (
              <div>
                <p className="font-bold">Check the facts here</p>
                <ul className="mt-1 space-y-1">
                  {post.sources.map((link) => <li key={link}><a href={link} target="_blank" rel="noopener noreferrer" className="break-all text-brand hover:underline">{link}</a></li>)}
                </ul>
              </div>
            )}
          </div>
        )}
        {error && <p role="alert" className="rounded-ui bg-danger-bg px-3 py-2 text-sm text-danger">{error}</p>}
        <div role="group" aria-label="Platforms" tabIndex={0} className={clsx('flex snap-x items-stretch gap-3 overflow-x-auto overscroll-x-contain pb-2', shown.length === 1 && 'justify-center')}>
          {shown.map((c) => (
            <section key={c.id} aria-label={c.name} className="flex w-[340px] max-w-full shrink-0 snap-start flex-col gap-2">
              <h3 className="flex items-center gap-2 text-sm font-bold"><BrandLogo id={c.id} size={18} title={c.name} /> {c.name}</h3>
              {/* Drawn at 85% of its size in the chat: smaller, with the same line breaks */}
              <div tabIndex={0} className="max-h-[46vh] flex-1 overflow-y-auto overscroll-y-contain rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-brand">
                <div style={{ zoom: 0.85 }}><PlatformPreview id={c.id} text={textFor(post, c.id)} name={name} linkedin={linkedin} full /></div>
              </div>
              {/* The same height on every card, so the buttons line up */}
              <div className="flex min-h-[92px] flex-col justify-between gap-2 rounded-ui border border-line px-3 py-2.5">
                {c.id === 'linkedin' ? toLinkedIn : (
                  <>
                    <p className="text-xs text-muted">{pasteHint[c.id] || `Copies the text and opens ${c.name}. Paste it there.`}</p>
                    <button type="button" onClick={() => copyAndOpen(c.id)} className="flex w-full items-center justify-center gap-2 rounded-ui border border-line px-4 py-2 text-sm font-bold hover:bg-hover">
                      {copied === c.id ? <><Check size={15} className="text-good" /> Text copied</> : <><Copy size={15} /> Copy and open {c.name}</>}
                    </button>
                  </>
                )}
              </div>
            </section>
          ))}
        </div>

        {post.status === 'pending' && (
          <div className="flex gap-2 border-t border-line pt-4">
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="What should change? (optional)"
              className="min-w-0 flex-1 rounded-ui border border-line bg-page px-3 py-2 text-sm outline-none focus:border-brand" />
            <button type="button" disabled={busy} onClick={() => run(() => onReject(note))} className="rounded-ui border border-line px-3 py-2 text-sm font-bold hover:bg-hover">
              Send back
            </button>
          </div>
        )}

        {post.testRun && !published && <p role="status" className="text-sm font-semibold text-good">Test run passed. Nothing was sent to LinkedIn.</p>}
      </div>
    </Modal>
  )
}
