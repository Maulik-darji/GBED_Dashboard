// GET /api/social/linkedin/connect — sends an admin's browser to LinkedIn to
// allow posting to their own profile (step 2 of the authorization code flow).
// LinkedIn then comes back to /api/social/linkedin/callback.
import { HttpError, allowMethods, clientIp, cookie, isHttps, ownOrigin, redirect, route } from '../../_lib/http.js'
import { authorizeUrl, canConnect, newState } from '../../_lib/publishers/linkedinAuth.js'
import { limit } from '../../_lib/rateLimit.js'
import { requireUser } from '../../_lib/session.js'

const base = () => (process.env.BASE_PATH || '/').replace(/\/?$/, '/')
export const callbackUrl = (req) => `${ownOrigin(req)}${base()}api/social/linkedin/callback`
export const STATE_COOKIE = 'gbed_li_state'
export const stateCookiePath = () => `${base()}api/social/linkedin`

export default route(async (req, res) => {
  allowMethods(req, 'GET')
  const user = await requireUser(req, 'admin')
  if (!canConnect()) throw new HttpError(503, 'Add LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET to .env.local, then restart.')
  await limit('linkedin-connect', clientIp(req), 20, 15 * 60)

  const { state, cookieValue } = newState(user.email)
  // Lax so it comes back on LinkedIn's redirect; HttpOnly, 10 minutes, these routes only
  const set = cookie(STATE_COOKIE, cookieValue, { maxAge: 600, secure: isHttps(req), sameSite: 'Lax', path: stateCookiePath() })
  req.log.info('linkedin.connect_started')
  redirect(res, authorizeUrl(callbackUrl(req), state), { 'Set-Cookie': set })
})
