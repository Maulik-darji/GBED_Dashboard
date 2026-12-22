import clsx from 'clsx'
import { Bookmark, ChartNoAxesColumn, Check, ChevronLeft, ChevronRight, Copy, Ellipsis, Globe, Heart, ImageIcon, MessageCircle, Pencil, Play, Repeat2, Send, Share2, ThumbsDown, ThumbsUp, Type, Video, X as Cross } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { channels } from '../../config/platforms'
import { fitsOnX, postLength, X_LIMIT } from '../../services/postLength'
import { textFor } from '../../services/posterDraft'
import BrandLogo from '../ui/BrandLogo'
import CompanyAvatar from './CompanyAvatar'
import LinkedInPreview, { PREVIEW_WIDTH } from './LinkedInPreview'
import PostEditor from './PostEditor'
import PostText from './PostText'

// How the post will look on each platform (likenesses, not the platforms' own
// rendering). Long texts are folded where the platform folds them.
const font = { fontFamily: '-apple-system, system-ui, "Segoe UI", Roboto, sans-serif' }

// Posts have no picture here yet, so its place is kept free (and low, to save room)
function Media({ icon: Icon = ImageIcon, className, children }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-2 bg-[#efefef] px-6 text-center text-xs text-[#737373] ${className}`}>
      <Icon size={30} strokeWidth={1.5} aria-hidden="true" />
      {children}
    </div>
  )
}

function Instagram({ text, name, full }) {
  return (
    <article className="overflow-hidden rounded-lg border border-[#dbdbdb] bg-white text-[#0f1419]" style={font}>
      <header className="flex items-center gap-2.5 px-3 py-2.5">
        <CompanyAvatar name={name} className="h-8 w-8 text-[11px]" />
        <p className="min-w-0 flex-1 truncate text-sm font-semibold">{name}</p>
        <Ellipsis size={18} aria-hidden="true" />
      </header>
      <Media className="h-40">Your photo or video goes here. Instagram needs one.</Media>
      <div className="flex items-center gap-4 px-3 pt-3" aria-hidden="true">
        <Heart size={23} /><MessageCircle size={23} /><Send size={22} /><Bookmark size={23} className="ml-auto" />
      </div>
      <p className="whitespace-pre-wrap break-words px-3 pb-3.5 pt-2.5 text-sm leading-[18px]">
        <span className="font-semibold">{name}</span> <PostText text={text} color="#00376b" fold={full ? undefined : { chars: 125, lines: 3, more: 'more' }} />
      </p>
    </article>
  )
}

function Facebook({ text, name, full }) {
  return (
    <article className="rounded-lg border border-[#dddfe2] bg-white text-[#050505]" style={font}>
      <header className="flex items-center gap-2.5 px-4 pt-3">
        <CompanyAvatar name={name} className="h-10 w-10 text-sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold leading-5">{name}</p>
          <p className="flex items-center gap-1 text-xs text-[#65676b]">Just now · <Globe size={11} aria-hidden="true" /></p>
        </div>
        <Ellipsis size={20} className="text-[#65676b]" aria-hidden="true" />
      </header>
      <p className="whitespace-pre-wrap break-words px-4 py-3 text-[15px] leading-5"><PostText text={text} color="#0064d1" fold={full ? undefined : { chars: 477, lines: 5, more: 'See more' }} /></p>
      <div className="mx-4 flex justify-around border-t border-[#ced0d4] py-2.5 text-[13px] font-semibold text-[#65676b]" aria-hidden="true">
        <span className="flex items-center gap-1.5"><ThumbsUp size={17} /> Like</span>
        <span className="flex items-center gap-1.5"><MessageCircle size={17} /> Comment</span>
        <span className="flex items-center gap-1.5"><Share2 size={17} /> Share</span>
      </div>
    </article>
  )
}

function XPost({ text, name }) {
  const over = postLength(text, 'x') - X_LIMIT
  return (
    <article className="flex gap-2.5 rounded-lg border border-[#cfd9de] bg-white px-4 py-3 text-[#0f1419]" style={font}>
      <CompanyAvatar name={name} className="h-10 w-10 text-sm" />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1 text-[15px] leading-5"><span className="truncate font-bold">{name}</span><span className="shrink-0 text-[#536471]">· now</span></p>
        <p className="whitespace-pre-wrap break-words text-[15px] leading-5"><PostText text={text} color="#1d9bf0" max={fitsOnX(text)} /></p>
        <div className="mt-3 flex justify-between text-[#536471]" aria-hidden="true">
          <MessageCircle size={17} /><Repeat2 size={18} /><Heart size={17} /><ChartNoAxesColumn size={17} /><Bookmark size={17} />
        </div>
        {over > 0 && <p className="mt-2 text-xs text-[#b3261e]">{over} characters too many. The marked part won’t fit.</p>}
      </div>
    </article>
  )
}

// The first line stands in for the video's title
function YouTube({ text, name, full }) {
  return (
    <article className="overflow-hidden rounded-lg border border-[#e5e5e5] bg-white text-[#0f0f0f]" style={font}>
      <Media icon={Play} className="h-36">Your video goes here.</Media>
      <div className="space-y-2.5 p-3">
        <p className="line-clamp-2 break-words text-base font-bold leading-snug">{text.trim().split('\n')[0].slice(0, 100)}</p>
        <div className="flex items-center gap-2.5">
          <CompanyAvatar name={name} />
          <p className="min-w-0 flex-1 truncate text-sm font-semibold">{name}</p>
          <span aria-hidden="true" className="flex items-center gap-3 rounded-full bg-[#f2f2f2] px-3 py-2"><ThumbsUp size={16} /><ThumbsDown size={16} /></span>
        </div>
        <p className="whitespace-pre-wrap break-words rounded-xl bg-[#f2f2f2] p-3 text-sm leading-5"><PostText text={text} color="#065fd4" fold={full ? undefined : { chars: 160, lines: 3, more: '...more' }} /></p>
      </div>
    </article>
  )
}

const previews = { instagram: Instagram, facebook: Facebook, x: XPost, youtube: YouTube }

/** How `text` looks on one platform. `full`: never folded, to read all of it before it goes out. */
export function PlatformPreview({ id, text, name, linkedin, full = false }) {
  if (id === 'linkedin') return <LinkedInPreview text={text} author={linkedin.account || name} picture={linkedin.picture} headline={linkedin.headline} />
  const Preview = previews[id]
  return <Preview text={text} name={name} full={full} />
}

const iconButton = 'rounded-lg p-1.5 text-muted hover:bg-hover hover:text-text'
const mediaKinds = { image: [ImageIcon, 'Image idea'], video: [Video, 'Video idea'], none: [Type, 'No image needed'] }

// One platform: its post, what to show with it, and what to check
function Card({ channel, text, media, checks, name, linkedin, onEdit, onRemove }) {
  const [editing, setEditing] = useState(false)
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    await navigator.clipboard?.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  const [Icon, title] = mediaKinds[media?.type] || []
  return (
    <section data-card aria-label={`${channel.name} post`} className={`${PREVIEW_WIDTH} shrink-0 snap-start space-y-2`}>
      <div className="flex items-center gap-1.5 text-xs font-semibold text-muted">
        <BrandLogo id={channel.id} size={14} title={channel.name} /> {channel.name}
        <span className="ml-auto flex">
          <button type="button" onClick={copy} aria-label={`Copy ${channel.name} text`} title="Copy text" className={iconButton}>{copied ? <Check size={14} className="text-good" /> : <Copy size={14} />}</button>
          {onEdit && !editing && <button type="button" onClick={() => setEditing(true)} aria-label={`Edit ${channel.name} text`} title="Edit text" className={iconButton}><Pencil size={14} /></button>}
          {onRemove && <button type="button" onClick={onRemove} aria-label={`Remove ${channel.name} from this post`} title={`Remove ${channel.name} from this post`} className={iconButton}><Cross size={14} /></button>}
        </span>
      </div>
      {editing && onEdit
        ? <PostEditor value={text} label={`${channel.name} text`} onChange={onEdit} onDone={() => setEditing(false)} />
        : <PlatformPreview id={channel.id} text={text} name={name} linkedin={linkedin} />}
      {Icon && (
        <div className="rounded-ui border border-line bg-card px-3 py-2 text-xs text-muted">
          <p className="mb-1.5 text-sm font-bold text-text">AI suggestion</p>
          <p className="flex items-start gap-2 break-words">
            <Icon size={14} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
            <span className="min-w-0"><span className="font-bold text-text">{title}:</span> {media.idea}</span>
          </p>
        </div>
      )}
      {checks?.length > 0 && (
        <ul aria-label={`${channel.name} check`} className="flex flex-wrap gap-1.5">
          {checks.map((c) => (
            <li key={c.label} className={clsx('rounded-full px-2.5 py-1 text-[11px] font-semibold', c.ok ? 'bg-good/10 text-good' : 'bg-warn/15 text-text')}>
              {c.ok ? '✓' : '!'} {c.value}{!c.ok && <span className="font-normal"> · {c.tip}</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

// One card per platform, in a row that scrolls sideways.
//   draft      see services/posterDraft.js
//   name       the company's everyday name
//   linkedin   { account, picture, headline } of the connected account, when known
//   check      (text, channel) => what to show under a card; missing for older drafts
//   onEdit     (channel, text) => …; missing when it can't be changed
//   onRemove   (channel) => …; missing when it can't be taken off the post
export default function PostPreviews({ draft, picked, name, linkedin, check, onEdit, onRemove }) {
  const row = useRef(null)
  const shown = channels.filter((c) => picked.includes(c.id))
  // A platform that was just added may be out of sight at the end of the row
  const ids = shown.map((c) => c.id).join()
  const before = useRef(ids)
  useEffect(() => {
    const old = before.current.split(',')
    before.current = ids
    const added = ids.split(',').findIndex((id) => !old.includes(id))
    const card = row.current.querySelectorAll('[data-card]')[added]
    if (card) row.current.scrollTo({ left: card.offsetLeft - row.current.offsetLeft, behavior: 'smooth' })
  }, [ids])
  const move = (by) => row.current.scrollBy({ left: by * 412, behavior: 'smooth' })
  return (
    <div>
      {shown.length > 2 && (
        <div className="mb-1 flex items-center justify-end gap-1 text-xs text-muted">
          <span className="mr-auto">{shown.length} platforms</span>
          <button type="button" onClick={() => move(-1)} aria-label="Scroll to the previous platform" title="Previous" className={iconButton}><ChevronLeft size={16} /></button>
          <button type="button" onClick={() => move(1)} aria-label="Scroll to the next platform" title="Next" className={iconButton}><ChevronRight size={16} /></button>
        </div>
      )}
      <div ref={row} tabIndex={0} role="group" aria-label="Posts by platform" className="flex snap-x items-start gap-3 overflow-x-auto overscroll-x-contain pb-2">
        {shown.map((c) => {
          const text = textFor(draft, c.id)
          return <Card key={c.id} channel={c} text={text} media={draft.medias?.[c.id]} checks={check?.(text, c.id)} name={name} linkedin={linkedin} onEdit={onEdit && ((value) => onEdit(c.id, value))} onRemove={onRemove && (() => onRemove(c.id))} />
        })}
      </div>
    </div>
  )
}
