// POST /api/auth/logout — clears the session cookie.
import { allowMethods, assertSameOrigin, route, send } from '../_lib/http.js'
import { currentUser, endSession } from '../_lib/session.js'

export default route(async (req, res) => {
  allowMethods(req, 'POST')
  assertSameOrigin(req)
  const user = await currentUser(req)
  endSession(req, res)
  if (user) req.log.info('auth.logout', { email: user.email })
  send(res, 200, { ok: true })
})
