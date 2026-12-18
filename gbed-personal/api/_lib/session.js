// Signed, HttpOnly session cookie. The browser cannot read it (no JavaScript
// access), cannot forge it (HMAC-SHA256 with SESSION_SECRET), and does not send
// it to other sites (SameSite=Strict). The user's role lives inside the signed
// token, so editing anything in the browser cannot make someone an admin.

import { pagesOf } from './access.js'
import { findPerson } from './accounts.js'
import { config, requireSessionSecret } from './config.js'
import { b64url, hmac, randomToken, safeEqual } from './crypto.js'
import { HttpError, cookie, isHttps, parseCookies } from './http.js'
import { log, maskEmail } from './log.js'

const NAME_SECURE = '__Host-gbed_personal_session' // __Host- = Secure, Path=/, no Domain: cannot be set by a subdomain
const NAME_LOCAL = 'gbed_personal_session' // plain http://localhost during development

const cookieName = (req) => (isHttps(req) ? NAME_SECURE : NAME_LOCAL)

function sign(payload) {
  const body = b64url(JSON.stringify(payload))
  const sig = b64url(hmac(requireSessionSecret(), body))
  return `${body}.${sig}`
}

/**
 * Check a session token. Returns its payload, or null with the reason logged
 * at debug level (set LOG_LEVEL=debug to see why a session was refused).
 */
export function verifyToken(token) {
  if (typeof token !== 'string' || !token) return null
  const refuse = (reason) => (log.debug('session.refused', { reason }), null)
  if (token.length > 2048) return refuse('too_long')
  const [body, sig] = token.split('.')
  if (!body || !sig) return refuse('malformed')
  const expected = b64url(hmac(requireSessionSecret(), body))
  if (!safeEqual(sig, expected)) return refuse('bad_signature') // forged, or SESSION_SECRET changed
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'))
    if (!payload.exp || Date.now() / 1000 > payload.exp) return refuse('expired')
    return payload
  } catch {
    return refuse('unreadable')
  }
}

/** Make a signed token for `user`. Exported for tests. */
export function signToken(user, via = 'code', now = Math.floor(Date.now() / 1000)) {
  return sign({ sub: user.email, role: user.role, via, iat: now, exp: now + config.sessionHours * 3600, jti: randomToken(12), pwd: user.passwordChangedAt || null })
}

// What the browser is allowed to know about the signed-in person
export const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, department: u.department })

// The same, plus the pages they may open (role rule + their own exceptions)
export async function sessionUser(u) {
  return { ...publicUser(u), pages: await pagesOf(u) }
}

export function startSession(req, res, user, via = 'code') {
  const maxAge = config.sessionHours * 3600
  const token = signToken(user, via)
  res.setHeader('Set-Cookie', cookie(cookieName(req), token, { maxAge, secure: isHttps(req) }))
}

export function endSession(req, res) {
  res.setHeader('Set-Cookie', cookie(cookieName(req), '', { maxAge: 0, secure: isHttps(req) }))
}

// The signed-in user, re-checked on every request, so a person who is removed,
// blocked, or whose role changes loses access at once.
export async function currentUser(req) {
  const payload = verifyToken(parseCookies(req)[cookieName(req)])
  if (!payload) return null
  const user = await findPerson(payload.sub)
  if (!user || user.status !== 'active') {
    log.info('session.user_removed', { email: maskEmail(payload.sub), status: user?.status || 'gone' })
    return null
  }
  // Still on a temporary password (chosen on the company dashboard), or the
  // password changed after this session began
  if (user.mustChange || (payload.pwd ?? null) !== (user.passwordChangedAt || null)) return null
  return user
}

/**
 * The signed-in user, who must also be allowed to open one of `pages` (see access.js).
 * @throws {HttpError} 401 or 403
 */
export async function requirePage(req, ...pages) {
  const user = await requireUser(req)
  const mine = await pagesOf(user)
  if (!pages.some((p) => mine.includes(p))) throw new HttpError(403, 'You do not have access to this.')
  return user
}

export async function requireUser(req, ...roles) {
  const user = await currentUser(req)
  if (!user) throw new HttpError(401, 'Please sign in.')
  if (roles.length && !roles.includes(user.role)) throw new HttpError(403, 'You do not have access to this.')
  return user
}
