// POST /api/auth/login   body: { "email": "...", "password": "..." }
//
// Checks the email and password against the stored hash (see
// _lib/passwordAuth.js) and sets our own session cookie.
//
// Replies:
//   200 { user }                      signed in (cookie set). user.mustChangePassword:
//                                     true when it was a temporary password from IT, and
//                                     they must choose their own before anything else
//   400 { error, requestId }          email or password not in a valid format
//   401 { error, requestId }          email and password do not match
//   403 { error, access, requestId }  right password, but the admin has not let them in
//                                     yet ("pending"), said no ("denied"), or the
//                                     temporary password has expired ("expired")
//   403 / 413 / 415                   cross-site, too large, not JSON
//   429 { error, requestId }          too many tries (Retry-After header)
//
// An unknown email and a wrong password get the SAME reply, so nobody can use
// this route to find out who has an account. Anything about the account's
// state is only said after the right password.

import { findPerson } from '../_lib/accounts.js'
import { HttpError, allowMethods, assertSameOrigin, clientIp, readJson, route, send } from '../_lib/http.js'
import { maskEmail } from '../_lib/log.js'
import { checkPassword, temporaryExpired } from '../_lib/passwordAuth.js'
import { limit } from '../_lib/rateLimit.js'
import { sessionUser, startSession } from '../_lib/session.js'

const EMAIL = /^[^\s@<>()[\]\\,;:"]{1,64}@[a-z0-9.-]{1,185}\.[a-z]{2,24}$/i

/** Limits, in one place so they are easy to find and change. */
export const LOGIN_LIMITS = {
  windowSec: 60, // wrong tries are counted per minute: a lock lasts at most 1 minute
  perIp: 20, // all accounts, from one address
  perEmail: 5, // one account, from anywhere
}

/**
 * Check and normalise the request body. Pure function: easy to test.
 * @returns {{ email: string, password: string }}
 * @throws {HttpError} 400
 */
export function parseLoginBody(body) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body?.password === 'string' ? body.password : ''
  if (email.length > 254 || !EMAIL.test(email) || !password || password.length > 128) {
    throw new HttpError(400, 'Enter a valid email and your password.')
  }
  return { email, password }
}

export default route(async (req, res) => {
  allowMethods(req, 'POST')
  assertSameOrigin(req)

  const ip = clientIp(req)
  await limit('login-ip', ip, LOGIN_LIMITS.perIp, LOGIN_LIMITS.windowSec)

  const { email, password } = parseLoginBody(await readJson(req))
  await limit('login-email', email, LOGIN_LIMITS.perEmail, LOGIN_LIMITS.windowSec)

  const user = await findPerson(email)
  const ok = await checkPassword(password, user?.codeHash) // always runs, even for unknown emails
  if (!user || !ok) {
    // `reason` is for the logs only; the user always sees the same message
    req.log.warn('auth.login.failed', { ip, email: maskEmail(email), reason: user ? 'wrong_password' : 'unknown_email' })
    throw new HttpError(401, 'That email and password do not match. Try again.')
  }
  if (user.status !== 'active') {
    req.log.info('auth.login.not_active', { ip, email: maskEmail(email), status: user.status })
    const message = user.status === 'pending'
      ? 'Your account is waiting for the admin to approve it. You can sign in once they do.'
      : 'The admin has not given this account access. Ask them if you think this is a mistake.'
    return send(res, 403, { error: message, access: user.status })
  }
  if (temporaryExpired(user)) {
    req.log.info('auth.login.temporary_expired', { ip, email: maskEmail(email) })
    return send(res, 403, { error: 'This temporary password has expired. Ask IT for a new one.', access: 'expired' })
  }

  startSession(req, res, user, 'password')
  req.log.info('auth.login.succeeded', { ip, email: user.email, role: user.role, temporary: user.mustChange || undefined })
  send(res, 200, { user: await sessionUser(user) })
})
