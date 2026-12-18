// Network helpers shared by the platform publishers.
//
// Every call has a timeout. Errors carry the platform's own message (cut to a
// safe length) so the dashboard can show exactly why a post was refused, but
// never a token: request headers are not part of any error.

export class PublishError extends Error {
  /**
   * @param {string} message shown to the user in the post's result
   * @param {{ status?: number, retry?: boolean }} [info]
   */
  constructor(message, { status = 0, retry = false, uncertain = false } = {}) {
    super(message)
    this.name = 'PublishError'
    this.status = status
    this.uncertain = uncertain // true: no answer came back, so the post may be live
    this.retry = retry // true: a later retry may work (rate limit, platform down)
  }
}

const clip = (s, n = 300) => {
  const t = String(s || '').replace(/\s+/g, ' ').trim()
  return t.length > n ? `${t.slice(0, n)}…` : t
}

// The readable part of a platform's error reply
function platformMessage(data, text) {
  if (!data) return clip(text) || 'no details'
  const e = data.error
  return clip(
    (typeof e === 'object' && (e.error_user_msg || e.message)) ||
      data.message ||
      data.detail ||
      (Array.isArray(data.errors) && data.errors.map((x) => x.message || x.detail).filter(Boolean).join('; ')) ||
      data.error_description ||
      (typeof e === 'string' && e) ||
      data.title ||
      text,
  )
}

/**
 * fetch() with a timeout that returns { status, headers, data } and throws a
 * PublishError naming the platform when the reply is not 2xx.
 * creates: true on the call that makes the post live. Without an answer to that
 * one, nobody knows if it went out, so the error says to check first.
 */
export async function request(platform, url, { method = 'GET', headers = {}, json, form, body, timeoutMs = 20000, creates = false } = {}) {
  const h = { Accept: 'application/json', ...headers }
  let payload = body
  if (json !== undefined) {
    h['Content-Type'] = 'application/json'
    payload = JSON.stringify(json)
  } else if (form !== undefined) {
    h['Content-Type'] = 'application/x-www-form-urlencoded'
    payload = new URLSearchParams(Object.entries(form).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString()
  }
  let res, text
  try {
    res = await fetch(url, { method, headers: h, body: payload, signal: AbortSignal.timeout(timeoutMs) })
    text = await res.text()
  } catch (err) {
    const timedOut = err?.name === 'TimeoutError' || err?.name === 'AbortError'
    if (creates) throw new PublishError(`${platform} did not answer, so the post may be live. Check ${platform} before retrying.`, { uncertain: true })
    throw new PublishError(`${platform} did not answer${timedOut ? ' in time' : ''}. Try again.`, { retry: true })
  }
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    // not JSON
  }
  if (!res.ok) {
    // It broke half way through making the post live
    if (creates && res.status >= 500) throw new PublishError(`${platform} had a problem, so the post may be live. Check ${platform} before retrying. [HTTP ${res.status}]`, { status: res.status, uncertain: true })
    const why = platformMessage(data, text)
    const hint =
      res.status === 401 ? ' (the access token is wrong or has expired: make a new one)' :
      res.status === 403 ? ' (the token is missing a permission, or the app is not approved for this)' :
      res.status === 429 ? ' (rate limit: wait and retry)' : ''
    throw new PublishError(`${platform} refused it: ${why}${hint} [HTTP ${res.status}]`, { status: res.status, retry: res.status === 429 || res.status >= 500 })
  }
  return { status: res.status, headers: res.headers, data, text }
}

// Hosts a media link may never point at (this Mac, the local network)
const PRIVATE_HOST = /^(localhost|.*\.local|.*\.localhost|0\.0\.0\.0|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|169\.254\.\d+\.\d+|\[?::1\]?|\[?f[cd][0-9a-f]{2}:.*)$/i

/** A public https:// link, or a PublishError. Platforms fetch media from links themselves. */
export function publicUrl(value, what = 'link') {
  let u
  try {
    u = new URL(String(value || ''))
  } catch {
    throw new PublishError(`The ${what} is not a valid web address.`)
  }
  if (u.protocol !== 'https:') throw new PublishError(`The ${what} must start with https://`)
  if (PRIVATE_HOST.test(u.hostname)) throw new PublishError(`The ${what} must be on the public internet (platforms cannot read files on this Mac).`)
  return u
}

/**
 * Download media we must upload ourselves (LinkedIn images, YouTube videos).
 * @returns {Promise<{ bytes: Buffer, type: string }>}
 */
export async function download(platform, link, { maxBytes, kind }) {
  const url = publicUrl(link, `${kind} link`)
  let res
  try {
    res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(120000) })
  } catch {
    throw new PublishError(`Could not download the ${kind} for ${platform}. Check that the link opens in a private browser window.`)
  }
  if (!res.ok) throw new PublishError(`Could not download the ${kind} for ${platform}: the link answered HTTP ${res.status}.`)
  const type = String(res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase()
  if (!type.startsWith(`${kind}/`)) throw new PublishError(`The ${kind} link does not point at a${kind === 'image' ? 'n' : ''} ${kind} file (it is "${type || 'unknown'}").`)
  const declared = Number(res.headers.get('content-length') || 0)
  if (declared > maxBytes) throw new PublishError(`The ${kind} is too big (${Math.round(declared / 1e6)} MB; the limit here is ${Math.round(maxBytes / 1e6)} MB).`)
  const chunks = []
  let size = 0
  for await (const chunk of res.body) {
    size += chunk.length
    if (size > maxBytes) throw new PublishError(`The ${kind} is too big (the limit here is ${Math.round(maxBytes / 1e6)} MB).`)
    chunks.push(chunk)
  }
  return { bytes: Buffer.concat(chunks), type }
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
