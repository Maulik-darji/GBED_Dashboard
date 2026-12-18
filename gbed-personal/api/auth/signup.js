// POST /api/auth/signup   body: { "name", "email", "department", "password" }
//
// Creates the Supabase Auth user (Supabase emails a confirmation link) and
// saves an access request as "pending": they cannot sign in until an admin
// approves it in Settings → Users. People listed in GBED_USERS are active at
// once. Without Supabase (local development only) the password is stored as a
// scrypt hash in .data/accounts.json instead.
//
// Replies:
//   202 { ok: true, confirm } request saved (or the email already has an account:
//                             same reply, so this cannot be used to find accounts).
//                             confirm: true when Supabase sent a confirmation email
//   400 { error }             a field is missing or not in a valid format
//   429                       too many requests
//   503 { error }             no place to save accounts (database not connected)

import { createAccount, storeReady } from '../_lib/accounts.js'
import { hashSecret } from '../_lib/crypto.js'
import { HttpError, allowMethods, assertSameOrigin, clientIp, ownOrigin, readJson, route, send } from '../_lib/http.js'
import { maskEmail } from '../_lib/log.js'
import { createSupabaseUser, passwordMode, passwordProblem } from '../_lib/passwordAuth.js'
import { NAME } from '../_lib/names.js'
import { limit } from '../_lib/rateLimit.js'

const EMAIL = /^[^\s@<>()[\]\\,;:"]{1,64}@[a-z0-9.-]{1,185}\.[a-z]{2,24}$/i

export const SIGNUP_LIMITS = { windowSec: 60 * 60, perIp: 10 }

/** Check and normalise the request body. Pure function: easy to test. */
export function parseSignupBody(body) {
  const s = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max + 1) : '')
  const name = s(body?.name, 80).replace(/\s+/g, ' ')
  const email = s(body?.email, 254).toLowerCase()
  const department = s(body?.department, 80).replace(/[<>]/g, '')
  const password = typeof body?.password === 'string' ? body.password : ''
  if (!NAME.test(name)) throw new HttpError(400, 'Enter your full name.')
  if (email.length > 254 || !EMAIL.test(email)) throw new HttpError(400, 'Enter a valid email address.')
  const problem = passwordProblem(password, { email, name })
  if (problem) throw new HttpError(400, problem)
  return { name, email, department, password }
}

export default route(async (req, res) => {
  allowMethods(req, 'POST')
  assertSameOrigin(req)
  await limit('signup-ip', clientIp(req), SIGNUP_LIMITS.perIp, SIGNUP_LIMITS.windowSec)
  if (!storeReady()) throw new HttpError(503, 'Creating accounts needs the database, which is not connected yet. Ask the admin to add you.')
  const mode = passwordMode()
  if (mode === 'shared') throw new HttpError(503, 'Accounts are made by the admin on the company dashboard.')
  if (mode === 'off') throw new HttpError(503, 'Sign-up needs Supabase, which is not set up yet.')

  const { name, email, department, password } = parseSignupBody(await readJson(req))
  if (mode === 'supabase') {
    const base = (process.env.BASE_PATH || '/').replace(/\/?$/, '/')
    const made = await createSupabaseUser({ email, password, name, redirectTo: `${ownOrigin(req)}${base}login?confirmed=1` })
    if (!made.ok) throw new HttpError(502, made.message)
  }
  // With Supabase the password lives there only; locally we keep its hash
  const codeHash = mode === 'local' ? await hashSecret(password) : ''
  const added = await createAccount({ name, email, department, codeHash })
  req.log.info(added ? 'auth.signup.requested' : 'auth.signup.exists', { email: maskEmail(email), mode })
  send(res, 202, { ok: true, confirm: mode === 'supabase' })
})
