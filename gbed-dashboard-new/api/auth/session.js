// GET /api/auth/session — who is signed in (or null). The browser asks this on
// every page load; it never stores the role or anything else itself.
import { clientIp, allowMethods, route, send } from '../_lib/http.js'
import { limit } from '../_lib/rateLimit.js'
import { currentUser, sessionUser } from '../_lib/session.js'

export default route(async (req, res) => {
  allowMethods(req, 'GET')
  await limit('session', clientIp(req), 300, 60)
  const user = await currentUser(req)
  send(res, 200, { user: user ? await sessionUser(user) : null })
})
