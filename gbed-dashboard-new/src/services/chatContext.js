// What the AI gets to know about the chat so far. It has no memory of its own, and
// a long chat would cost more and fill its limits, so: everything the person
// asked is kept for longest, then the answers and posts, newest first.
import { textFor } from './posterDraft.js'

const BUDGET = 6000 // characters, about 1,500 tokens
const FACTS = 5000
const cut = (text, n) => { const t = text.trim().replace(/\s+/g, ' '); return t.length > n ? `${t.slice(0, n)}…` : t }

/** The chat as text, oldest first. The post on screen is sent on its own, so it is only named here. */
export function chatContext(turns, budget = BUDGET) {
  const current = turns.findLast((t) => t.draft)
  const asks = turns.map((t) => (t.ask ? `Person: ${cut(t.ask, 500)}` : ''))
  const answers = turns.map((t) => {
    if (t === current) return 'You: (wrote the post so far)'
    if (t.reply) return `You: ${cut(t.reply, 600)}`
    if (t.draft) return `You: (wrote an earlier post for ${(t.channels || ['linkedin']).join(', ')}) ${cut(textFor(t, t.channels?.[0]), 400)}`
    return t.ask ? 'You: (could not answer)' : ''
  })
  let left = budget
  // Puts in as many as fit, newest first; the rest are left out
  const fit = (lines) => {
    const kept = lines.map(() => '')
    for (let i = lines.length - 1; i >= 0; i--) {
      if (lines[i].length > left) break
      kept[i] = lines[i]
      left -= lines[i].length + 1
    }
    return kept
  }
  const a = fit(asks)
  const b = fit(answers)
  return turns.flatMap((_, i) => [a[i], b[i]]).filter(Boolean).join('\n')
}

/** Every fact found in the chat, the newest search first, each once. */
export function chatFacts(turns) {
  const lines = [...new Set(turns.toReversed().flatMap((t) => (t.facts || '').split('\n')).map((l) => l.trim()).filter(Boolean))]
  let size = 0
  return lines.filter((l) => (size += l.length + 1) <= FACTS).join('\n')
}
