// The only way the browser talks to the server. Same-origin requests only;
// the session cookie is HttpOnly, so JavaScript here never sees it.
//
// Errors: every failed call throws ApiError with
//   status     HTTP status (0 = no connection)
//   message    safe to show the user
//   requestId  the server's ID for this request — search the server logs for it.
//   retryAfter for 429 (too many attempts): seconds until they may try again.
// For server faults (5xx) the message ends with "(ref: 1a2b3c4d)" so a user can
// quote it to IT.

const BASE = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/api`

export class ApiError extends Error {
  constructor(status, message, requestId, retryAfter = 0) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.requestId = requestId
    this.retryAfter = retryAfter // seconds to wait, for 429 "too many attempts"
  }
}

/**
 * POST and read a reply that arrives one JSON object per line. onLine gets each
 * 'log' line; the 'result' line is returned; an 'error' line is thrown.
 */
export async function apiStream(path, body, onLine) {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { Accept: 'application/x-ndjson', 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => { throw new ApiError(0, 'Can’t reach the server. Check your connection and try again.') })
  if (!res.ok) {
    const data = await res.json().catch(() => null)
    throw new ApiError(res.status, data?.error || 'Something went wrong. Please try again.', data?.requestId)
  }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    const lines = (buffer + value).split('\n')
    buffer = lines.pop()
    for (const text of lines.filter(Boolean)) {
      const line = JSON.parse(text)
      if (line.type === 'result') return line
      if (line.type === 'error') throw new ApiError(line.status, line.error)
      onLine(line)
    }
  }
  throw new ApiError(0, 'The connection ended before the post was written. Try again.')
}

export async function api(path, { method = 'GET', body, signal } = {}) {
  let res
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      credentials: 'same-origin',
      cache: 'no-store',
      headers: body === undefined ? { Accept: 'application/json' } : { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
  } catch (err) {
    if (err.name === 'AbortError') throw err
    throw new ApiError(0, 'Can’t reach the server. Check your connection and try again.')
  }
  let data = null
  try {
    data = await res.json()
  } catch {
    // empty or non-JSON reply
  }
  if (!res.ok) {
    const requestId = data?.requestId || res.headers.get('X-Request-Id') || undefined
    let message = data?.error || 'Something went wrong. Please try again.'
    if (res.status >= 500 && requestId) message += ` (ref: ${requestId.slice(-8)})`
    if (import.meta.env.DEV) console.warn(`[api] ${method} ${path} → ${res.status}`, { requestId, error: data?.error })
    const retryAfter = res.status === 429 ? Math.max(0, Number(res.headers.get('Retry-After')) || 0) : 0
    throw new ApiError(res.status, message, requestId, retryAfter)
  }
  return data
}
