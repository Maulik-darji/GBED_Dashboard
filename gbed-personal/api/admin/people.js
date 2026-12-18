// Admin only: people, access requests and page access (Settings).
//
// GET  /api/admin/people
//   → { people: [...], access: { roles, users }, store: { ready } }
//
// POST /api/admin/people   one change per call, body is one of:
//   { action: "approve", email, role? }      let a pending (or blocked) account in
//   { action: "deny",    email }             refuse / block an account
//   { action: "remove",  email }             delete an account
//   { action: "role",    email, role }       make someone admin or team
//   { action: "role-page", role, page, on }  common rule for a role
//   { action: "user-page", email, page, value }  per-person rule; value
//                                            true / false, or null = follow the role
//   { action: "copy-access", email, to, except?, forNew }
//                                            give others the same pages as `email`:
//                                            to "all" (every member of their role),
//                                            "except" (all but `except: [emails]`) or
//                                            "none"; forNew: also people who join later
// Built-in people (GBED_USERS) can't be changed here, only their page rules.

import { copyAccess, clearUser, readAccess, setRolePage, setUserPage, ROLES } from '../_lib/access.js'
import { builtInPeople, findPerson, listAccounts, removeAccount, storeReady, updateAccount } from '../_lib/accounts.js'
import { directory } from '../_lib/config.js'
import { HttpError, allowMethods, assertSameOrigin, clientIp, readJson, route, send } from '../_lib/http.js'
import { maskEmail } from '../_lib/log.js'
import { limit } from '../_lib/rateLimit.js'
import { requireUser } from '../_lib/session.js'

const view = (p, builtIn) => ({
  id: p.id, name: p.name, email: p.email, role: p.role, department: p.department,
  status: builtIn ? 'active' : p.status, builtIn, via: p.via || 'code',
  requestedAt: p.requestedAt || null, decidedAt: p.decidedAt || null, decidedBy: p.decidedBy || null,
})

async function snapshot() {
  const builtIn = await builtInPeople()
  const saved = (await listAccounts()).filter((a) => !builtIn.some((b) => b.email === a.email))
  return {
    people: [...builtIn.map((p) => view(p, true)), ...saved.map((p) => view(p, false))],
    access: await readAccess(),
    store: { ready: storeReady() },
  }
}

export default route(async (req, res) => {
  allowMethods(req, 'GET', 'POST')
  await limit('admin-people', clientIp(req), 120, 60)

  if (req.method === 'GET') {
    await requireUser(req, 'admin')
    return send(res, 200, await snapshot())
  }

  assertSameOrigin(req)
  const me = await requireUser(req, 'admin')
  const body = await readJson(req)
  const action = String(body?.action || '')
  const email = String(body?.email || '').trim().toLowerCase()

  if (action === 'copy-access') {
    const source = await findPerson(email)
    if (!source || source.status !== 'active') throw new HttpError(404, 'No one with that email.')
    const builtIn = directory()
    // Everyone with this role now: built-in people and saved accounts (also waiting ones)
    const members = [...builtIn, ...(await listAccounts()).filter((a) => a.status !== 'denied' && !builtIn.some((b) => b.email === a.email))]
      .filter((p) => p.role === source.role).map((p) => p.email)
    const left = new Set((Array.isArray(body.except) ? body.except.slice(0, 500) : []).map((e) => String(e).toLowerCase()))
    const to = String(body.to || 'none')
    if (!['all', 'except', 'none'].includes(to)) throw new HttpError(400, 'Choose who should get this access.')
    if (to === 'except' && !left.size) throw new HttpError(400, 'Tick who to leave out.')
    const targets = to === 'none' ? [] : members.filter((m) => !left.has(m))
    await copyAccess(source, members, targets, body.forNew === true)
  } else if (action === 'role-page') {
    await setRolePage(String(body.role), String(body.page), body.on === true)
  } else if (action === 'user-page') {
    if (!(await findPerson(email))) throw new HttpError(404, 'No one with that email.')
    const value = body.value === null ? null : body.value === true
    await setUserPage(email, String(body.page), value)
  } else {
    if (!['approve', 'deny', 'remove', 'role'].includes(action)) throw new HttpError(400, 'Unknown action.')
    if (directory().some((u) => u.email === email)) throw new HttpError(400, 'This person is built in. Change them in the GBED_USERS setting.')
    if (email === me.email) throw new HttpError(400, 'You can’t change your own account.')
    const role = body.role === undefined ? undefined : String(body.role)
    if (role !== undefined && !ROLES.includes(role)) throw new HttpError(400, 'Unknown role.')
    const stamp = { decidedAt: new Date().toISOString(), decidedBy: me.email }

    let done
    if (action === 'approve') done = await updateAccount(email, { status: 'active', ...(role ? { role } : {}), ...stamp })
    if (action === 'deny') done = await updateAccount(email, { status: 'denied', ...stamp })
    if (action === 'role') {
      if (!role) throw new HttpError(400, 'Choose a role.')
      done = await updateAccount(email, { role })
    }
    if (action === 'remove') {
      await removeAccount(email)
      await clearUser(email)
      done = true
    }
    if (!done) throw new HttpError(404, 'No account with that email.')
  }

  req.log.info('admin.people.changed', { by: me.email, action, email: email ? maskEmail(email) : undefined })
  send(res, 200, await snapshot())
})
