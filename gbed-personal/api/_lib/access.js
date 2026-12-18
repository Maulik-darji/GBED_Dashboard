// Who can open which dashboard page (RBAC), decided on the server so it is the
// same in every browser.
//
//   roles:  the common rule for everyone in a role, e.g. { team: { planner: true } }
//   users:  per-person exceptions on top of the role, e.g.
//           { "a@x.com": { settings: false, researcher: true } }
//           A page missing here follows the role.
// Admins can always open everything. "Settings" is admin-only and can never be
// given to anyone else.
//
// Saved in the Supabase table public.app_settings (key 'access') once the
// database is connected, otherwise in .data/access.json (development).

import path from 'node:path'
import { HttpError } from './http.js'
import { log } from './log.js'
import { changeSetting, readSetting } from './settings.js'

// Must match the `key`s in src/config/navigation.js
export const PAGES = ['master', 'home', 'approvals', 'publisher', 'researcher', 'poster', 'media', 'posts', 'planner', 'settings']
// Pages only the main site has (none today). Both sites share these rules, so their settings are kept
const OTHER_SITE = []
export const ADMIN_ONLY = ['settings']
export const ROLES = ['admin', 'team']

const DEFAULT = {
  roles: { team: Object.fromEntries(PAGES.filter((p) => !ADMIN_ONLY.includes(p)).map((p) => [p, true])) },
  users: {},
}

const file = () => process.env.ACCESS_FILE || path.resolve('.data', 'access.json')

// Keep only known roles, pages and true/false values
function clean(raw) {
  const out = { roles: {}, users: {} }
  for (const role of ROLES.filter((r) => r !== 'admin')) {
    const saved = raw?.roles?.[role] || {}
    out.roles[role] = Object.fromEntries(PAGES.map((p) => [p, ADMIN_ONLY.includes(p) ? false : typeof saved[p] === 'boolean' ? saved[p] : DEFAULT.roles[role]?.[p] ?? false]))
    for (const p of OTHER_SITE) if (typeof saved[p] === 'boolean') out.roles[role][p] = saved[p]
  }
  for (const [email, pages] of Object.entries(raw?.users || {})) {
    const rules = Object.fromEntries(Object.entries(pages || {}).filter(([p, v]) => (PAGES.includes(p) || OTHER_SITE.includes(p)) && !ADMIN_ONLY.includes(p) && typeof v === 'boolean'))
    if (Object.keys(rules).length) out.users[email.toLowerCase()] = rules
  }
  return out
}

/** The saved rules. Throws when they can't be read: guessing could open blocked pages. */
export async function readAccess() {
  try {
    return clean((await readSetting('access', file())) || DEFAULT)
  } catch (err) {
    log.error('access.read_failed', { reason: err.message })
    throw new HttpError(503, 'Can’t check your access right now. Please try again.')
  }
}

/** The pages this person can open right now. Admins never depend on the saved rules. */
export const pagesOf = async (user) => (user.role === 'admin' ? [...PAGES] : pagesFor(user, await readAccess()))

const saveAccess = (change) =>
  changeSetting('access', file(), (saved) => clean(change(clean(saved || DEFAULT))), 'Saving access rules needs the database, which is not connected yet.')

function checkPage(page) {
  if (!PAGES.includes(page)) throw new HttpError(400, 'Unknown page.')
  if (ADMIN_ONLY.includes(page)) throw new HttpError(400, 'That page is for admins only.')
}

/** The common rule: can everyone in `role` open `page`? */
export function setRolePage(role, page, on) {
  checkPage(page)
  if (!ROLES.includes(role) || role === 'admin') throw new HttpError(400, 'Admins always have every page.')
  return saveAccess((a) => ({ ...a, roles: { ...a.roles, [role]: { ...a.roles[role], [page]: Boolean(on) } } }))
}

/** A per-person exception. `value` true/false, or null to follow the role again. */
export function setUserPage(email, page, value) {
  checkPage(page)
  const e = String(email).toLowerCase()
  return saveAccess((a) => {
    const mine = { ...a.users[e] }
    if (value === null) delete mine[page]
    else mine[page] = Boolean(value)
    return { ...a, users: { ...a.users, [e]: mine } }
  })
}

/**
 * Give other people exactly the same pages as `source` (a person).
 *   members   emails of everyone with the source's role right now
 *   targets   which of them get the same pages ([] = nobody now)
 *   forNew    true: people who join later get the same pages too (it becomes
 *             the role rule). Members who are NOT targets keep exactly what
 *             they have today.
 */
export function copyAccess(source, members, targets, forNew) {
  const role = source.role
  if (!ROLES.includes(role) || role === 'admin') throw new HttpError(400, 'Admins always have every page.')
  const emails = members.map((e) => String(e).toLowerCase())
  const chosen = new Set(targets.map((e) => String(e).toLowerCase()).filter((e) => emails.includes(e) && e !== source.email))
  if (!chosen.size && !forNew) throw new HttpError(400, 'Choose who should get this access.')
  return saveAccess((a) => {
    const pages = PAGES.filter((p) => !ADMIN_ONLY.includes(p))
    const want = new Set(pagesFor(source, a))
    const oldRole = { ...a.roles[role] }
    const roles = { ...a.roles, [role]: forNew ? { ...oldRole, ...Object.fromEntries(PAGES.map((p) => [p, want.has(p)])) } : oldRole }
    const users = Object.fromEntries(Object.entries(a.users).map(([e, r]) => [e, { ...r }]))
    // Store only what differs from the role rule
    const setTo = (email, has) => {
      const own = Object.fromEntries(Object.entries(users[email] || {}).filter(([p]) => OTHER_SITE.includes(p)))
      for (const p of pages) if (has(p) !== Boolean(roles[role][p])) own[p] = has(p)
      if (Object.keys(own).length) users[email] = own
      else delete users[email]
    }
    for (const e of emails) {
      if (chosen.has(e) || e === source.email) setTo(e, (p) => want.has(p))
      else {
        const today = new Set(pagesFor({ email: e, role }, a)) // keep exactly what they have
        setTo(e, (p) => today.has(p))
      }
    }
    return { roles, users }
  })
}

/** Remove every exception for a person (e.g. when the account is deleted). */
export function clearUser(email) {
  const e = String(email).toLowerCase()
  return saveAccess((a) => {
    const users = { ...a.users }
    delete users[e]
    return { ...a, users }
  })
}

/** The pages this person can open, after the role rule and their own exceptions. */
export function pagesFor(user, access) {
  if (user.role === 'admin') return [...PAGES]
  const role = access.roles[user.role] || {}
  const mine = access.users[user.email] || {}
  return PAGES.filter((p) => !ADMIN_ONLY.includes(p) && (p in mine ? mine[p] : Boolean(role[p])))
}
