import { Check, Copy, ExternalLink, Loader2, Send } from 'lucide-react'
import { useState } from 'react'
import { channelById } from '../../config/platforms'
import BrandLogo from '../ui/BrandLogo'
import Modal from '../ui/Modal'
import LinkedInPreview from './LinkedInPreview'

// Where to paste a post on the platforms we cannot post to directly yet
const composeUrl = {
  instagram: () => 'https://www.instagram.com/',
  facebook: () => 'https://www.facebook.com/',
  x: (text) => `https://x.com/intent/post?text=${encodeURIComponent(text)}`,
  youtube: () => 'https://studio.youtube.com/',
}

// Admin only: read the post once more, then publish it.
export default function PostDialog({ post, linkedin, onPublish, onReject, onClose }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [copied, setCopied] = useState('')
  const published = post.status === 'published'
  const others = post.channels.filter((c) => c !== 'linkedin')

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
    navigator.clipboard?.writeText(post.text)
    setCopied(id)
    window.open(composeUrl[id](post.text), '_blank', 'noopener,noreferrer')
  }

  return (
    <Modal title="Post to social media" onClose={onClose}>
      <div className="space-y-4 px-6 py-5">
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
        {post.channels.includes('linkedin') ? (
          <div>
            <p className="mb-1.5 text-xs font-semibold text-muted">LinkedIn preview · in the feed, long posts are folded behind “…more”</p>
            <LinkedInPreview text={post.text} author={linkedin.account} picture={linkedin.picture} headline={linkedin.headline} />
          </div>
        ) : (
          <p className="whitespace-pre-wrap rounded-ui border border-line bg-page p-3 text-sm leading-relaxed">{post.text}</p>
        )}

        {post.channels.includes('linkedin') && (
          <div className="rounded-ui border border-line p-3">
            {published ? (
              <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-good">
                <Check size={15} /> {post.testRun ? 'Test run: nothing was sent to LinkedIn.' : 'Posted to LinkedIn.'}
                {post.url && <a href={post.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-brand hover:underline">View <ExternalLink size={13} /></a>}
              </p>
            ) : linkedin.ready || linkedin.testRun ? (
              <>
                <p className="text-xs text-muted">
                  {linkedin.testRun ? 'Test mode: nothing will be sent. ' : 'This goes live at once, publicly, on the LinkedIn account '}
                  {!linkedin.testRun && <span className="font-semibold text-text">{linkedin.account || 'that is connected'}</span>}
                </p>
                <button type="button" disabled={busy} onClick={() => run(onPublish)}
                  className="mt-2 flex items-center gap-2 rounded-ui bg-brand px-4 py-2.5 text-sm font-bold text-on-brand hover:bg-brand-hover disabled:opacity-60">
                  {busy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} Post to LinkedIn now
                </button>
              </>
            ) : (
              <p className="text-xs text-warn">LinkedIn is not connected yet.</p>
            )}
          </div>
        )}

        {others.length > 0 && (
          <div>
            <p className="mb-2 text-xs text-muted">Direct posting is not connected for these yet. The text is copied, then paste it on the platform.</p>
            <div className="flex flex-wrap gap-2">
              {others.map((id) => (
                <button key={id} type="button" onClick={() => copyAndOpen(id)} className="flex items-center gap-2 rounded-ui border border-line px-3 py-2 text-sm font-semibold hover:bg-hover">
                  <BrandLogo id={id} size={15} title={channelById[id].name} />
                  {channelById[id].name}
                  {copied === id ? <Check size={13} className="text-good" /> : <Copy size={13} />}
                </button>
              ))}
            </div>
          </div>
        )}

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
        {error && <p role="alert" className="rounded-ui bg-danger-bg px-3 py-2 text-sm text-danger">{error}</p>}
      </div>
    </Modal>
  )
}
