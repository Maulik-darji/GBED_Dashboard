// GET /api/auth/entra/callback?code=… — finishes Microsoft sign-in.
import { createAccount, findPerson } from '../../_lib/accounts.js'
import { domainAllowed, entraReady, exchangeCode } from '../../_lib/entra.js'
import { allowMethods, clientIp, cookie, isHttps, parseCookies, redirect, route } from '../../_lib/http.js'
import { limit } from '../../_lib/rateLimit.js'
import { maskEmail } from '../../_lib/log.js'
import { startSession } from '../../_lib/session.js'

const base = (process.env.BASE_PATH || '/').replace(/\/?$/, '/')
const fail = (res, req, reason) =>
  redirect(res, `${base}login?error=${encodeURIComponent(reason)}`, {
    'Set-Cookie': cookie('gbed_pkce', '', { maxAge: 0, secure: isHttps(req), sameSite: 'Lax', path: `${base}api/auth/entra` }),
  })

export default route(async (req, res) => {
  allowMethods(req, 'GET')
  if (!entraReady()) return fail(res, req, 'microsoft-off')
  await limit('entra-callback', clientIp(req), 30, 15 * 60)

  const code = new URL(req.url, 'http://x').searchParams.get('code') || ''
  const verifier = parseCookies(req).gbed_pkce || ''
  if (!/^[\w-]{8,256}$/.test(code) || !verifier) {
    req.log.warn('auth.entra.bad_callback', { missing: [!code && 'auth code', !verifier && 'pkce cookie'].filter(Boolean) })
    return fail(res, req, 'microsoft-failed')
  }

  let identity
  try {
    identity = await exchangeCode(code, verifier)
  } catch (err) {
    req.log.error('auth.entra.exchange_failed', { reason: err.message })
    return fail(res, req, 'microsoft-failed')
  }

  if (!identity.confirmed || !domainAllowed(identity.email)) {
    req.log.warn('auth.entra.refused', { email: maskEmail(identity.email), confirmed: identity.confirmed, domainAllowed: domainAllowed(identity.email) })
    return fail(res, req, 'not-allowed')
  }
  let user = await findPerson(identity.email)
  // First Microsoft sign-in of a company email: ask the admin for access
  if (!user) {
    await createAccount({ email: identity.email, name: identity.name || identity.email, department: '', codeHash: '', via: 'microsoft' })
    req.log.info('auth.entra.access_requested', { email: maskEmail(identity.email) })
    return fail(res, req, 'pending')
  }
  if (user.status !== 'active') return fail(res, req, user.status === 'pending' ? 'pending' : 'not-allowed')

  startSession(req, res, user, 'microsoft')
  req.log.info('auth.login.succeeded', { email: user.email, role: user.role, via: 'microsoft' })
  // startSession set the session cookie; add the PKCE clean-up next to it
  const session = res.getHeader('Set-Cookie')
  res.setHeader('Set-Cookie', [session, cookie('gbed_pkce', '', { maxAge: 0, secure: isHttps(req), sameSite: 'Lax', path: `${base}api/auth/entra` })])
  redirect(res, `${base}master`)
})
