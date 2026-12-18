// The only way the browser talks to the server. Same-origin requests only;
// the session cookie is HttpOnly, so JavaScript here never sees it.
//
// Errors: every failed call throws ApiError with
//   status     HTTP status (0 = no connection)
//   message    safe to show the user
//   requestId  the server's ID for this request — search the server logs for it.
// For server faults (5xx) the message ends with "(ref: 1a2b3c4d)" so a user can
// quote it to IT.

const BASE = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/api`

export class ApiError extends Error {
  constructor(status, message, requestId) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.requestId = requestId
  }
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
    throw new ApiError(res.status, message, requestId)
  }
  return data
}
