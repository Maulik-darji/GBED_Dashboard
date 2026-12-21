// POST /api/auth/login   body: { "email": "...", "password": "..." }
//
// Checks the email and password with Supabase Auth on the server (see
// _lib/passwordAuth.js) and sets our own session cookie.
//
// Replies:
//   200 { user }                      signed in (cookie set)
//   400 { error, requestId }          email or password not in a valid format
//   401 { error, requestId }          email and password do not match
//   403 { error, access, requestId }  right password, but the email is not confirmed
//                                     (access: "unconfirmed"), or the admin has not let
//                                     them in yet ("pending") or said no ("denied")
//   503 { error }                     Supabase is not set up or did not answer
//   403 / 413 / 415                   cross-site, too large, not JSON
//   429 { error, requestId }          too many tries (Retry-After header)
//
// An unknown email and a wrong password get the SAME reply, so nobody can use
// this route to find out who has an account. Whether an account is still
// waiting for the admin is only said after the right password.

import { findPerson } from '../_lib/accounts.js'
import { HttpError, allowMethods, assertSameOrigin, clientIp, readJson, route, send } from '../_lib/http.js'
import { maskEmail } from '../_lib/log.js'
import { checkPassword } from '../_lib/passwordAuth.js'
import { limit } from '../_lib/rateLimit.js'
import { sessionUser, startSession } from '../_lib/session.js'

const EMAIL = /^[^\s@<>()[\]\\,;:"]{1,64}@[a-z0-9.-]{1,185}\.[a-z]{2,24}$/i

/** Limits, in one place so they are easy to find and change. */
export const LOGIN_LIMITS = {
  windowSec: 15 * 60,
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
  const check = await checkPassword(email, password, user?.codeHash) // always runs, even for unknown emails
  if (check.reason === 'unavailable') {
    req.log.error('auth.login.unavailable', { ip, email: maskEmail(email) })
    throw new HttpError(503, 'Sign-in is not available: Supabase is not set up or did not answer. Check SUPABASE_URL and SUPABASE_ANON_KEY.')
  }
  if (!user || check.reason === 'invalid') {
    // `reason` is for the logs only; the user always sees the same message
    req.log.warn('auth.login.failed', { ip, email: maskEmail(email), reason: user ? 'wrong_password' : 'unknown_email' })
    throw new HttpError(401, 'That email and password do not match. Try again.')
  }
  if (check.reason === 'unconfirmed') {
    return send(res, 403, { error: 'Confirm your email first: open the link Supabase sent you, then sign in.', access: 'unconfirmed' })
  }
  if (user.status !== 'active') {
    req.log.info('auth.login.not_active', { ip, email: maskEmail(email), status: user.status })
    const message = user.status === 'pending'
      ? 'Your account is waiting for the admin to approve it. You can sign in once they do.'
      : 'The admin has not given this account access. Ask them if you think this is a mistake.'
    return send(res, 403, { error: message, access: user.status })
  }

  if (user.mustChange) {
    return send(res, 401, { error: 'This is a temporary password. Sign in to the company dashboard first and choose your own.' })
  }

  startSession(req, res, user, 'password')
  req.log.info('auth.login.succeeded', { ip, email: user.email, role: user.role })
  send(res, 200, { user: await sessionUser(user) })
})
