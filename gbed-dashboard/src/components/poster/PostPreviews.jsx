import { Bookmark, ChartNoAxesColumn, Ellipsis, Globe, Heart, ImageIcon, MessageCircle, Play, Repeat2, Send, Share2, ThumbsDown, ThumbsUp } from 'lucide-react'
import { channels } from '../../config/platforms'
import BrandLogo from '../ui/BrandLogo'
import LinkedInPreview from './LinkedInPreview'
import PostText from './PostText'

// How the post will look on each platform (likenesses, not the platforms' own
// rendering). Long texts are folded where the platform folds them.
const font = { fontFamily: '-apple-system, system-ui, "Segoe UI", Roboto, sans-serif' }

function Avatar({ name, className = 'h-9 w-9 text-xs' }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('')
  return <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full bg-brand font-semibold text-white ${className}`}>{initials}</span>
}

// Posts have no picture here yet, so its place is kept free
function Media({ icon: Icon = ImageIcon, className, children }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-2 bg-[#efefef] px-6 text-center text-xs text-[#737373] ${className}`}>
      <Icon size={30} strokeWidth={1.5} aria-hidden="true" />
      {children}
    </div>
  )
}

function Instagram({ text, name }) {
  return (
    <article className="overflow-hidden rounded-lg border border-[#dbdbdb] bg-white text-[#0f1419]" style={font}>
      <header className="flex items-center gap-2.5 px-3 py-2.5">
        <Avatar name={name} className="h-8 w-8 text-[11px]" />
        <p className="min-w-0 flex-1 truncate text-sm font-semibold">{name}</p>
        <Ellipsis size={18} aria-hidden="true" />
      </header>
      <Media className="aspect-square">Your photo or video goes here. Instagram needs one.</Media>
      <div className="flex items-center gap-4 px-3 pt-3" aria-hidden="true">
        <Heart size={23} /><MessageCircle size={23} /><Send size={22} /><Bookmark size={23} className="ml-auto" />
      </div>
      <p className="whitespace-pre-wrap break-words px-3 pb-3.5 pt-2.5 text-sm leading-[18px]">
        <span className="font-semibold">{name}</span> <PostText text={text} color="#00376b" fold={{ chars: 125, lines: 3, more: 'more' }} />
      </p>
    </article>
  )
}

function Facebook({ text, name }) {
  return (
    <article className="rounded-lg border border-[#dddfe2] bg-white text-[#050505]" style={font}>
      <header className="flex items-center gap-2.5 px-4 pt-3">
        <Avatar name={name} className="h-10 w-10 text-sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold leading-5">{name}</p>
          <p className="flex items-center gap-1 text-xs text-[#65676b]">Just now · <Globe size={11} aria-hidden="true" /></p>
        </div>
        <Ellipsis size={20} className="text-[#65676b]" aria-hidden="true" />
      </header>
      <p className="whitespace-pre-wrap break-words px-4 py-3 text-[15px] leading-5"><PostText text={text} color="#0064d1" fold={{ chars: 477, lines: 5, more: 'See more' }} /></p>
      <div className="mx-4 flex justify-around border-t border-[#ced0d4] py-2.5 text-[13px] font-semibold text-[#65676b]" aria-hidden="true">
        <span className="flex items-center gap-1.5"><ThumbsUp size={17} /> Like</span>
        <span className="flex items-center gap-1.5"><MessageCircle size={17} /> Comment</span>
        <span className="flex items-center gap-1.5"><Share2 size={17} /> Share</span>
      </div>
    </article>
  )
}

function XPost({ text, name }) {
  return (
    <article className="flex gap-2.5 rounded-lg border border-[#cfd9de] bg-white px-4 py-3 text-[#0f1419]" style={font}>
      <Avatar name={name} className="h-10 w-10 text-sm" />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1 text-[15px] leading-5"><span className="truncate font-bold">{name}</span><span className="shrink-0 text-[#536471]">· now</span></p>
        <p className="whitespace-pre-wrap break-words text-[15px] leading-5"><PostText text={text} color="#1d9bf0" max={280} /></p>
        <div className="mt-3 flex justify-between text-[#536471]" aria-hidden="true">
          <MessageCircle size={17} /><Repeat2 size={18} /><Heart size={17} /><ChartNoAxesColumn size={17} /><Bookmark size={17} />
        </div>
        {text.length > 280 && <p className="mt-2 text-xs text-[#b3261e]">{text.length - 280} characters too many. The marked part won’t fit.</p>}
      </div>
    </article>
  )
}

// The first line stands in for the video's title
function YouTube({ text, name }) {
  return (
    <article className="overflow-hidden rounded-lg border border-[#e5e5e5] bg-white text-[#0f0f0f]" style={font}>
      <Media icon={Play} className="aspect-video">Your video goes here.</Media>
      <div className="space-y-2.5 p-3">
        <p className="line-clamp-2 break-words text-base font-bold leading-snug">{text.trim().split('\n')[0].slice(0, 100)}</p>
        <div className="flex items-center gap-2.5">
          <Avatar name={name} />
          <p className="min-w-0 flex-1 truncate text-sm font-semibold">{name}</p>
          <span aria-hidden="true" className="flex items-center gap-3 rounded-full bg-[#f2f2f2] px-3 py-2"><ThumbsUp size={16} /><ThumbsDown size={16} /></span>
        </div>
        <p className="whitespace-pre-wrap break-words rounded-xl bg-[#f2f2f2] p-3 text-sm leading-5"><PostText text={text} color="#065fd4" fold={{ chars: 160, lines: 3, more: '...more' }} /></p>
      </div>
    </article>
  )
}

const previews = { instagram: Instagram, facebook: Facebook, x: XPost, youtube: YouTube }

// One preview per picked platform, side by side.
//   name       the company's everyday name
//   linkedin   { account, picture, headline } of the connected account, when known
export default function PostPreviews({ text, picked, name, linkedin }) {
  const shown = channels.filter((c) => picked.includes(c.id))
  return (
    <div className={shown.length > 1 ? 'grid items-start gap-4 sm:grid-cols-2' : 'max-w-md'}>
      {shown.map((c) => {
        const Preview = previews[c.id]
        return (
          <section key={c.id} aria-label={`${c.name} preview`} className="min-w-0">
            <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted"><BrandLogo id={c.id} size={14} title={c.name} /> {c.name}</p>
            {c.id === 'linkedin'
              ? <LinkedInPreview text={text} author={linkedin.account || name} picture={linkedin.picture} headline={linkedin.headline} fold />
              : <Preview text={text} name={name} />}
          </section>
        )
      })}
    </div>
  )
}
