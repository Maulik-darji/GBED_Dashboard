// GET /api/social/linkedin/callback?code=…&state=… — LinkedIn sends the browser
// here after "Allow" (or "Cancel"). Checks the state, trades the code for a
// token, saves it encrypted, and goes back to the Auto-post page with
// ?linkedin=connected (or ?linkedin=<reason> when something went wrong).
import { findPerson } from '../../_lib/accounts.js'
import { allowMethods, clientIp, cookie, isHttps, parseCookies, redirect, route } from '../../_lib/http.js'
import { canConnect, checkState, exchangeCode, saveConnection } from '../../_lib/publishers/linkedinAuth.js'
import { limit } from '../../_lib/rateLimit.js'
import { STATE_COOKIE, callbackUrl, stateCookiePath } from './connect.js'

const base = () => (process.env.BASE_PATH || '/').replace(/\/?$/, '/')

export default route(async (req, res) => {
  allowMethods(req, 'GET')
  const clear = cookie(STATE_COOKIE, '', { maxAge: 0, secure: isHttps(req), sameSite: 'Lax', path: stateCookiePath() })
  const done = (result) => redirect(res, `${base()}publisher?linkedin=${encodeURIComponent(result)}`, { 'Set-Cookie': clear })

  if (!canConnect()) return done('not-set-up')
  await limit('linkedin-callback', clientIp(req), 30, 15 * 60)

  const q = new URL(req.url, 'http://x').searchParams
  const error = q.get('error')
  if (error) {
    req.log.info('linkedin.connect_declined', { error: error.slice(0, 60) })
    return done(error.startsWith('user_cancelled') ? 'cancelled' : 'refused')
  }

  // The state must match the signed cookie this browser got in /connect
  const email = checkState(parseCookies(req)[STATE_COOKIE], q.get('state'))
  const code = q.get('code') || ''
  if (!email || !/^[\w.~-]{8,2048}$/.test(code)) {
    req.log.warn('linkedin.bad_callback', { state: Boolean(email), code: Boolean(code) })
    return done('expired')
  }
  const user = await findPerson(email)
  if (!user || user.status !== 'active' || user.role !== 'admin') {
    req.log.warn('linkedin.not_admin')
    return done('not-allowed')
  }

  try {
    const conn = await exchangeCode(code, callbackUrl(req))
    await saveConnection(conn, user.email)
  } catch (err) {
    req.log.error('linkedin.exchange_failed', { reason: err.message })
    return done('failed')
  }
  done('connected')
})
