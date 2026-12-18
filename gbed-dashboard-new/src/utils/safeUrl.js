// Only http(s) links may be opened. Blocks javascript:, data: and similar
// URLs that could run code if they ever arrive from an API or a user.
// Returns undefined for anything unsafe, so <a href={safeUrl(x)}> renders
// a link that does nothing instead of one that runs code.
export function safeUrl(url, base = globalThis.location?.origin ?? 'http://localhost') {
  if (url === null || url === undefined || url === '') return undefined
  try {
    const u = new URL(String(url), base)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : undefined
  } catch {
    return undefined
  }
}
