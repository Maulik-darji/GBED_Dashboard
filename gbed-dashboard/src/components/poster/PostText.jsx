import { useState } from 'react'

const HIGHLIGHT = /(#[\p{L}\p{N}_]+|https?:\/\/[^\s]+)/u

// Where the platform folds a long text: after `chars`, or after `lines` line breaks
function cut(text, chars, lines) {
  const breaks = [...text.matchAll(/\n/g)]
  const end = Math.min(chars, breaks[lines - 1]?.index ?? Infinity)
  if (text.length <= end) return text
  const part = text.slice(0, end)
  // Not in the middle of a word
  return (/\s/.test(text[end]) ? part : part.replace(/\S+$/, '')).replace(/[\s.,;:]+$/, '') || part
}

// The text of a post in a preview: hashtags and links in the platform's colour.
//   fold   { chars, lines, more }: folded like in the feed; a click opens it
//   max    anything after this many characters is marked red
export default function PostText({ text, color, bold = false, fold, max = Infinity }) {
  const [open, setOpen] = useState(false)
  const shown = fold && !open ? cut(text, fold.chars, fold.lines) : text
  const parts = (t) => t.split(HIGHLIGHT).map((part, i) => (i % 2 ? <span key={i} className={bold ? 'font-semibold' : undefined} style={{ color }}>{part}</span> : part))
  return (
    <>
      {parts(shown.slice(0, max))}
      {shown.length > max && <mark className="bg-[#fdc9ce] text-inherit">{shown.slice(max)}</mark>}
      {shown !== text && <>… <button type="button" onClick={() => setOpen(true)} className="text-[#737373] hover:underline">{fold.more}</button></>}
    </>
  )
}
