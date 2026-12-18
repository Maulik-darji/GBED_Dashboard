// GET /api/auth/entra/start — sends the browser to Microsoft sign-in.
import { HttpError, allowMethods, clientIp, cookie, isHttps, ownOrigin, redirect, route } from '../../_lib/http.js'
import { authorizeUrl, entraReady, pkcePair } from '../../_lib/entra.js'
import { limit } from '../../_lib/rateLimit.js'

const api = `${(process.env.BASE_PATH || '/').replace(/\/?$/, '/')}api/auth/entra`

export default route(async (req, res) => {
  allowMethods(req, 'GET')
  if (!entraReady()) throw new HttpError(503, 'Microsoft sign-in is not set up yet.')
  await limit('entra-start', clientIp(req), 30, 15 * 60)

  const { verifier, challenge } = pkcePair()
  // Lax so the cookie comes back on Microsoft's redirect; HttpOnly, 10 minutes, callback path only.
  const pkce = cookie('gbed_pkce', verifier, { maxAge: 600, secure: isHttps(req), sameSite: 'Lax', path: api })
  redirect(res, authorizeUrl(`${ownOrigin(req)}${api}/callback`, challenge), { 'Set-Cookie': pkce })
})
