// The facts the web search found, as blocks to show. The AI writes them with
// markdown marks (**bold**, "- " lists, [name](link)); people should not see those.
const INLINE = /\*\*(.+?)\*\*|__(.+?)__|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|<?(https?:\/\/[^\s()<>\]]*[^\s()<>\].,;:*_])>?/g

/** "a **b** https://c.d" → [{ text }, { text, bold }, { text, href }] */
export function inlineParts(line) {
  const parts = []
  const plain = (t) => { const text = t.replace(/\*\*|`/g, ''); if (text) parts.push({ text }) }
  let at = 0
  for (const m of line.matchAll(INLINE)) {
    plain(line.slice(at, m.index))
    if (m[1] || m[2]) parts.push(...inlineParts(m[1] || m[2]).map((p) => ({ ...p, bold: true })))
    else parts.push(m[4] ? { text: m[3].replace(/\*\*/g, ''), href: m[4] } : { text: m[5], href: m[5] })
    at = m.index + m[0].length
  }
  plain(line.slice(at))
  return parts
}

/** [{ type: 'title' | 'item' | 'text', parts }], without empty lines and rules. */
export function factBlocks(facts) {
  return facts.split('\n').map((l) => l.trim()).filter((l) => l && !/^([-*_]\s*){3,}$/.test(l)).map((line) => {
    const heading = line.match(/^#{1,6}\s+(.+)$/)?.[1] || line.match(/^\*\*([^*]+)\*\*:?$/)?.[1]
    if (heading) return { type: 'title', parts: inlineParts(heading) }
    const item = line.match(/^(?:[-*•–]|\d{1,2}[.)])\s+(.+)$/)?.[1]
    return { type: item ? 'item' : 'text', parts: inlineParts(item || line) }
  })
}
