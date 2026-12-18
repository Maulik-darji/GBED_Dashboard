// POST /api/auth/name   body: { "name": "..." }  →  { user }
//
// The signed-in person changes their own name; nobody can change another
// person's here. A name someone else already has is refused, so nobody can
// pass as an approver.
import { listAccounts, builtInPeople, renamePerson } from '../_lib/accounts.js'
import { HttpError, allowMethods, assertSameOrigin, clientIp, readJson, route, send } from '../_lib/http.js'
import { maskEmail } from '../_lib/log.js'
import { cleanName } from '../_lib/names.js'
import { limit } from '../_lib/rateLimit.js'
import { requireUser, sessionUser } from '../_lib/session.js'

export default route(async (req, res) => {
  allowMethods(req, 'POST')
  assertSameOrigin(req)
  await limit('name', clientIp(req), 20, 60)
  const user = await requireUser(req)
  const name = cleanName((await readJson(req))?.name)

  const same = (a) => a.normalize('NFKC').toLowerCase()
  const others = [...(await builtInPeople()), ...(await listAccounts())].filter((p) => p.email !== user.email)
  if (others.some((p) => same(p.name) === same(name))) throw new HttpError(409, 'Someone else already has that name. Add a middle name or initial.')

  await renamePerson(user, name)
  req.log.info('auth.name.changed', { email: maskEmail(user.email) })
  send(res, 200, { user: await sessionUser({ ...user, name }) })
})
