// POST /api/auth/password   body: { "current": "...", "password": "..." }
//
// The signed-in person sets their own password. Used right after signing in
// with a temporary password from IT (they can't open anything else until they
// do), and works the same any other time.
//
// Replies:
//   200 { user }          saved; the session cookie is renewed and every other
//                         session of this person is signed out
//   400 { error }         new password breaks a rule or is the same as the old one,
//                         or a built-in person (GBED_USERS: changed in that setting)
//   401 { error }         not signed in, or the current password is wrong
//   429 { error }         too many tries

import { updateAccount } from '../_lib/accounts.js'
import { hashSecret } from '../_lib/crypto.js'
import { HttpError, allowMethods, assertSameOrigin, clientIp, readJson, route, send } from '../_lib/http.js'
import { maskEmail } from '../_lib/log.js'
import { checkPassword, passwordProblem } from '../_lib/passwordAuth.js'
import { limit } from '../_lib/rateLimit.js'
import { currentUser, sessionUser, startSession } from '../_lib/session.js'

export const PASSWORD_LIMITS = { windowSec: 60, perIp: 20, perEmail: 5 } // a lock lasts at most 1 minute

export default route(async (req, res) => {
  allowMethods(req, 'POST')
  assertSameOrigin(req)
  await limit('password-ip', clientIp(req), PASSWORD_LIMITS.perIp, PASSWORD_LIMITS.windowSec)

  const user = await currentUser(req) // also people still on a temporary password
  if (!user) throw new HttpError(401, 'Please sign in.')
  await limit('password-email', user.email, PASSWORD_LIMITS.perEmail, PASSWORD_LIMITS.windowSec)
  if (user.builtIn) throw new HttpError(400, 'This is a built-in account: its password is set in the GBED_USERS setting. Ask the developer to change it.')

  const body = await readJson(req)
  const current = typeof body?.current === 'string' ? body.current : ''
  const password = typeof body?.password === 'string' ? body.password : ''

  if (!current || current.length > 128 || !(await checkPassword(current, user.codeHash))) {
    req.log.warn('auth.password.wrong_current', { email: maskEmail(user.email) })
    throw new HttpError(401, user.mustChange ? 'The temporary password is not right. Use the one IT sent you.' : 'Your current password is not right.')
  }
  const problem = passwordProblem(password, { email: user.email, name: user.name })
  if (problem) throw new HttpError(400, problem)
  if (password === current) throw new HttpError(400, 'Choose a password that is different from the one you have now.')

  const updated = await updateAccount(user.email, {
    codeHash: await hashSecret(password),
    mustChange: false,
    tempExpiresAt: null,
    passwordChangedAt: new Date().toISOString(),
  })
  if (!updated) throw new HttpError(401, 'Please sign in.')

  startSession(req, res, updated, 'password') // a fresh cookie: the old ones stop working
  req.log.info('auth.password.changed', { email: maskEmail(user.email), wasTemporary: user.mustChange })
  send(res, 200, { user: await sessionUser(updated) })
})
