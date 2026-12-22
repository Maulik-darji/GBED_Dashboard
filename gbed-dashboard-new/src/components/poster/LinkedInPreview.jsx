import { ChevronDown, Ellipsis, Image, MessageCircle, Repeat2, Send, Smile, ThumbsUp } from 'lucide-react'
import PostText from './PostText'

// How the post will look on LinkedIn (a likeness, not LinkedIn's own
// rendering), with the whole text. The chat and the dialog before posting show it
// at the same width, so the lines break in the same places in both.
export const PREVIEW_WIDTH = 'w-[400px] max-w-full'

const initials = (name) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('')

function Avatar({ name, picture, className }) {
  return picture
    ? <img src={picture} alt="" referrerPolicy="no-referrer" className={`shrink-0 rounded-full object-cover ${className}`} />
    : <span className={`flex shrink-0 items-center justify-center rounded-full bg-[#0a66c2] font-semibold text-white ${className}`}>{initials(name)}</span>
}

export default function LinkedInPreview({ text, author, picture, headline }) {
  const name = author || 'Your LinkedIn account'
  return (
    <article className="rounded-lg border border-[#e0dfdc] bg-white px-3 pb-3 text-[#191919]" style={{ fontFamily: '-apple-system, system-ui, "Segoe UI", Roboto, sans-serif' }}>
      <header className="flex items-start gap-2 pt-3">
        <Avatar name={name} picture={picture} className="h-12 w-12 text-sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold leading-5">{name}</p>
          <p className="truncate text-xs text-[#666]">now{headline && ` · ${headline}`}</p>
        </div>
        <Ellipsis size={18} className="mt-1 text-[#666]" aria-hidden="true" />
      </header>
      <p className="whitespace-pre-wrap break-words py-3 text-sm leading-5">
        <PostText text={text} color="#0a66c2" bold />
      </p>
      <div className="flex items-center gap-6 px-1 py-1 text-[#404040]" aria-hidden="true">
        <span className="flex items-center gap-1"><Avatar name={name} picture={picture} className="h-6 w-6 text-[9px]" /><ChevronDown size={14} /></span>
        <ThumbsUp size={19} />
        <MessageCircle size={19} />
        <Repeat2 size={21} />
        <Send size={19} />
      </div>
      <div className="mt-3 flex items-center gap-3 rounded-full border border-[#e0dfdc] px-4 py-2 text-sm text-[#666]" aria-hidden="true">
        <span className="flex-1">Add a comment...</span>
        <Smile size={18} />
        <span className="rounded border-[1.5px] border-current px-0.5 text-[9px] font-bold leading-3">GIF</span>
        <Image size={18} />
      </div>
    </article>
  )
}
