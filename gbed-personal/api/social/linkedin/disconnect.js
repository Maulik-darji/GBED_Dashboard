// POST /api/social/linkedin/disconnect — forget the saved LinkedIn token (admins).
// LinkedIn still lists the app under Settings → Data privacy → Permitted
// services until it is removed there too.
import { allowMethods, assertSameOrigin, route, send } from '../../_lib/http.js'
import { clearConnection, connectionInfo } from '../../_lib/publishers/linkedinAuth.js'
import { requireUser } from '../../_lib/session.js'

export default route(async (req, res) => {
  allowMethods(req, 'POST')
  assertSameOrigin(req)
  const user = await requireUser(req, 'admin')
  await clearConnection(user.email)
  send(res, 200, { linkedin: connectionInfo() })
})
