// POST /api/auth/login   body: { "email": "...", "code": "123456" }
//
// Checks the 6-digit sign-in code on the server and sets the session cookie.
//
// Replies:
//   200 { user }                      signed in (cookie set)
//   400 { error, requestId }          email or code not in a valid format
//   401 { error, requestId }          email and code do not match
//   403 / 413 / 415                   cross-site, too large, not JSON
//   429 { error, requestId }          too many tries (Retry-After header)
//
// An unknown email and a wrong code get the SAME reply and take the same time,
// so nobody can use this route to find out who has an account.

import { findUser } from '../_lib/config.js'
import { verifySecret } from '../_lib/crypto.js'
import { HttpError, allowMethods, assertSameOrigin, clientIp, readJson, route, send } from '../_lib/http.js'
import { maskEmail } from '../_lib/log.js'
import { limit } from '../_lib/rateLimit.js'
import { publicUser, startSession } from '../_lib/session.js'

const EMAIL = /^[^\s@<>()[\]\\,;:"]{1,64}@[a-z0-9.-]{1,185}\.[a-z]{2,24}$/i
const CODE = /^\d{6}$/

/** Limits, in one place so they are easy to find and change. */
export const LOGIN_LIMITS = {
  windowSec: 15 * 60,
  perIp: 20, // all accounts, from one address
  perEmail: 5, // one account, from anywhere
}

/**
 * Check and normalise the request body. Pure function: easy to test.
 * @returns {{ email: string, code: string }}
 * @throws {HttpError} 400
 */
export function parseLoginBody(body) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
  const code = typeof body?.code === 'string' ? body.code.trim() : ''
  if (email.length > 254 || !EMAIL.test(email) || !CODE.test(code)) {
    throw new HttpError(400, 'Enter a valid email and 6-digit code.')
  }
  return { email, code }
}

export default route(async (req, res) => {
  allowMethods(req, 'POST')
  assertSameOrigin(req)

  const ip = clientIp(req)
  await limit('login-ip', ip, LOGIN_LIMITS.perIp, LOGIN_LIMITS.windowSec)

  const { email, code } = parseLoginBody(await readJson(req))
  await limit('login-email', email, LOGIN_LIMITS.perEmail, LOGIN_LIMITS.windowSec)

  const user = findUser(email)
  const ok = await verifySecret(code, user?.codeHash) // always runs, even for unknown emails
  if (!user || !ok) {
    // `reason` is for the logs only; the user always sees the same message
    req.log.warn('auth.login.failed', { ip, email: maskEmail(email), reason: user ? 'wrong_code' : 'unknown_email' })
    throw new HttpError(401, 'That email and code do not match. Try again.')
  }

  startSession(req, res, user, 'code')
  req.log.info('auth.login.succeeded', { ip, email: user.email, role: user.role })
  send(res, 200, { user: publicUser(user) })
})
