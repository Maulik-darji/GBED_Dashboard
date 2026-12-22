// How long a post is, as the platform itself counts. X has its own way
// (docs.x.com/fundamentals/counting-characters): a link is always 23, and an
// emoji or a Chinese / Japanese / Korean character is 2. The others count plainly.
export const X_LIMIT = 280
const LINK = /(?<![@\w.-])(?:(?:https?:\/\/|www\.)[^\s]*[^\s.,;:!?)"'’”]|(?:[a-z0-9-]+\.)+(?:com|in|org|net|io|co|gov|edu)\b(?:\/[^\s]*[^\s.,;:!?)"'’”])?)/gi
const letters = new Intl.Segmenter('en', { granularity: 'grapheme' })
const single = (n) => n <= 4351 || (n >= 8192 && n <= 8205) || (n >= 8208 && n <= 8223) || (n >= 8242 && n <= 8247)

function weigh(letter) {
  const points = [...letter]
  if (points.length > 1 && /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u.test(letter)) return 2 // one emoji made of several parts
  return points.reduce((sum, p) => sum + (single(p.codePointAt(0)) ? 1 : 2), 0)
}

// [{ text, weight }]: every link and every letter
function pieces(text) {
  const list = []
  const plain = (t) => { for (const { segment } of letters.segment(t)) list.push({ text: segment, weight: weigh(segment) }) }
  let at = 0
  for (const m of text.matchAll(LINK)) {
    plain(text.slice(at, m.index))
    list.push({ text: m[0], weight: 23 })
    at = m.index + m[0].length
  }
  plain(text.slice(at))
  return list
}

export const postLength = (text, channel) => (channel === 'x' ? pieces(text).reduce((sum, p) => sum + p.weight, 0) : text.length)

/** How much of the text fits in a post on X, as a place in the text. */
export function fitsOnX(text) {
  let used = 0
  let end = 0
  for (const p of pieces(text)) {
    used += p.weight
    if (used > X_LIMIT) break
    end += p.text.length
  }
  return end
}
