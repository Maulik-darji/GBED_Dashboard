// Email + password sign-in through Supabase Auth (personal copy).
//
// The browser never talks to Supabase and never sees a Supabase token: the
// server checks the password with Supabase, then sets our own signed session
// cookie (session.js), exactly like the company dashboard does after a code.
//
// Setup (about 5 minutes):
//   1. supabase.com → New project (the free plan is enough for this)
//   2. Project Settings → API: copy the Project URL and the anon key into
//      SUPABASE_URL and SUPABASE_ANON_KEY in .env.local
//   3. Authentication → Sign In / Providers → Email: keep it on. "Confirm
//      email" on is recommended (the confirmation link comes back here).
//   4. Authentication → URL Configuration → Redirect URLs: add
//      http://localhost:5174/personal/login
//   5. Create your account on the sign-in page ("Create an account"), confirm
//      the email, and sign in. Your email must be in GBED_USERS as admin.
//
// SHARED with the company dashboard: once SUPABASE_SERVICE_ROLE_KEY is set, the
// accounts are the company dashboard's own (team_members + GBED_USERS), so
// passwords are checked against their stored hashes ("shared" mode), accounts
// are made there, and Supabase Auth is not used for passwords.
//
// Until Supabase is set up, local development falls back to a password hash in
// GBED_USERS (codeHash, made with `npm run hash-password`). On Vercel there is
// no fallback: Supabase is required.

import { config } from './config.js'
import { verifySecret } from './crypto.js'
import { dbReady } from './supabase.js'

export const supabaseAuthReady = () => Boolean(config.supabase.url && config.supabase.anonKey)
const onVercel = () => Boolean(process.env.VERCEL)

/** Which way passwords are checked: "shared", "supabase", "local" (dev only) or "off". */
export const passwordMode = () => (dbReady() ? 'shared' : supabaseAuthReady() ? 'supabase' : onVercel() ? 'off' : 'local')

const headers = () => ({ apikey: config.supabase.anonKey, 'Content-Type': 'application/json' })

/**
 * Check an email and password.
 * @returns {Promise<{ ok: true } | { ok: false, reason: 'invalid' | 'unconfirmed' | 'unavailable' }>}
 */
export async function checkPassword(email, password, localHash) {
  const mode = passwordMode()
  if (mode === 'local' || mode === 'shared') return (await verifySecret(password, localHash)) ? { ok: true } : { ok: false, reason: 'invalid' }
  if (mode === 'off') return { ok: false, reason: 'unavailable' }

  let res
  try {
    res = await fetch(new URL('/auth/v1/token?grant_type=password', config.supabase.url), {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({ email, password }),
      signal: AbortSignal.timeout(8000),
    })
  } catch {
    return { ok: false, reason: 'unavailable' }
  }
  const data = await res.json().catch(() => ({}))
  if (res.ok) {
    const confirmed = Boolean(data?.user?.email_confirmed_at || data?.user?.confirmed_at)
    const same = String(data?.user?.email || '').toLowerCase() === email
    return confirmed && same ? { ok: true } : { ok: false, reason: 'unconfirmed' }
  }
  if (data?.error_code === 'email_not_confirmed' || /not confirmed/i.test(data?.msg || data?.error_description || '')) {
    return { ok: false, reason: 'unconfirmed' }
  }
  if (res.status >= 500 || res.status === 429) return { ok: false, reason: 'unavailable' }
  return { ok: false, reason: 'invalid' }
}

/**
 * Create the Supabase Auth user. Supabase sends the confirmation email.
 * An email that already exists gets the same "check your inbox" reply.
 * @returns {Promise<{ ok: true } | { ok: false, message: string }>}
 */
export async function createSupabaseUser({ email, password, name, redirectTo }) {
  const url = new URL('/auth/v1/signup', config.supabase.url)
  if (redirectTo) url.searchParams.set('redirect_to', redirectTo)
  let res
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({ email, password, data: { full_name: name } }),
      signal: AbortSignal.timeout(8000),
    })
  } catch {
    return { ok: false, message: 'Supabase did not answer. Try again in a minute.' }
  }
  if (res.ok) return { ok: true }
  const data = await res.json().catch(() => ({}))
  if (data?.error_code === 'user_already_exists') return { ok: true }
  if (data?.error_code === 'weak_password') return { ok: false, message: 'Supabase says that password is too weak. Use a longer one.' }
  if (res.status === 429) return { ok: false, message: 'Too many sign-ups just now. Try again in a minute.' }
  return { ok: false, message: 'Supabase could not create the account. Check the Supabase settings.' }
}

// The rules live in one file shared with the sign-up page, so the checklist the
// person sees and what the server accepts are always the same.
export { passwordProblem } from '../../src/utils/passwordRules.js'
