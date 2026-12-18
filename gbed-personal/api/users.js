// GET /api/users — the people who can sign in (names for approvers, authors…).
// Any signed-in person. Never includes codes, hashes or pending requests.
import { activePeople } from './_lib/accounts.js'
import { allowMethods, clientIp, route, send } from './_lib/http.js'
import { limit } from './_lib/rateLimit.js'
import { publicUser, requireUser } from './_lib/session.js'

export default route(async (req, res) => {
  allowMethods(req, 'GET')
  await limit('users', clientIp(req), 120, 60)
  await requireUser(req)
  send(res, 200, { users: (await activePeople()).map(publicUser) })
})
