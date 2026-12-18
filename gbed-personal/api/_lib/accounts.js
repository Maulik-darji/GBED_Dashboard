// Accounts people create themselves. A new account starts as "pending" and can
// sign in only after an admin approves it (Settings → Users).
//
// Two kinds of people can sign in:
//   * built-in: listed in the GBED_USERS env var. Always active; change them in
//     the env var, not in the dashboard. Keep at least one admin here.
//   * accounts: created from the "Create account" screen (or a first Microsoft
//     sign-in), saved in the store below, and approved by an admin.
//
// Where accounts are saved:
//   * Supabase table public.team_members, once SUPABASE_URL and
//     SUPABASE_SERVICE_ROLE_KEY are set (see supabase/schema.sql).
//   * Otherwise a local JSON file (.data/accounts.json, never committed), for
//     development. On Vercel the disk is not kept, so sign-ups there need Supabase.

import fs from 'node:fs/promises'
import path from 'node:path'
import { directory } from './config.js'
import { HttpError } from './http.js'
import { log } from './log.js'
import { builtInNames, saveBuiltInName } from './names.js'
import { db, dbReady } from './supabase.js'

export const STATUSES = ['pending', 'active', 'denied']
const file = () => process.env.ACCOUNTS_FILE || path.resolve('.data', 'accounts.json')
const onVercel = () => Boolean(process.env.VERCEL)

export const storeReady = () => dbReady() || !onVercel()

function requireStore() {
  if (!storeReady()) throw new HttpError(503, 'New accounts need the database, which is not connected yet. Ask the admin.')
}

// ---- local file backend ----------------------------------------------------
async function readFile() {
  try {
    const list = JSON.parse(await fs.readFile(file(), 'utf8'))
    return Array.isArray(list) ? list : []
  } catch (err) {
    if (err.code === 'ENOENT') return []
    log.error('accounts.file_unreadable', { reason: err.message })
    throw err // never an empty list: the next save would erase every account
  }
}

// One write at a time, so two sign-ups at once cannot overwrite each other
let queue = Promise.resolve()
function writeFile(change) {
  const run = queue.then(async () => {
    const list = await readFile()
    const next = change(list)
    await fs.mkdir(path.dirname(file()), { recursive: true })
    const tmp = `${file()}.${process.pid}.tmp`
    await fs.writeFile(tmp, JSON.stringify(next, null, 2), { mode: 0o600 })
    await fs.rename(tmp, file())
    return next
  })
  queue = run.catch(() => {})
  return run
}

// ---- Supabase backend ------------------------------------------------------
const fromRow = (r) => ({
  id: r.id, email: r.email, name: r.name, role: r.role, department: r.department || '',
  status: r.status, codeHash: r.code_hash || '', via: r.via || 'code',
  mustChange: r.must_change === true, passwordChangedAt: r.password_changed_at || null,
  requestedAt: r.created_at, decidedAt: r.decided_at || null, decidedBy: r.decided_by || null,
})
const toRow = (a) => ({
  email: a.email, name: a.name, role: a.role, department: a.department, status: a.status,
  code_hash: a.codeHash || null, via: a.via, decided_at: a.decidedAt, decided_by: a.decidedBy,
})

// ---- shared ----------------------------------------------------------------
const clean = (a) => ({
  id: Number(a.id) || 0,
  email: String(a.email).toLowerCase(),
  name: String(a.name || a.email).slice(0, 80),
  role: a.role === 'admin' ? 'admin' : 'team',
  department: String(a.department || '').slice(0, 80),
  status: STATUSES.includes(a.status) ? a.status : 'pending',
  codeHash: typeof a.codeHash === 'string' ? a.codeHash : '',
  via: a.via === 'microsoft' ? 'microsoft' : 'code',
  mustChange: a.mustChange === true,
  passwordChangedAt: a.passwordChangedAt || null,
  requestedAt: a.requestedAt || null,
  decidedAt: a.decidedAt || null,
  decidedBy: a.decidedBy || null,
})

/** Every account saved in the store (not the built-in ones). */
export async function listAccounts() {
  if (dbReady()) return (await db('team_members', { query: { select: '*', order: 'created_at.desc' } })).map(fromRow).map(clean)
  if (onVercel()) return []
  return (await readFile()).map(clean)
}

export async function findAccount(email) {
  const e = String(email || '').trim().toLowerCase()
  if (dbReady()) {
    const rows = await db('team_members', { query: { select: '*', email: `eq.${e}`, limit: 1 } })
    return rows[0] ? clean(fromRow(rows[0])) : null
  }
  return (await listAccounts()).find((a) => a.email === e) || null
}

/** Save a new account request. Returns false if the email is already taken. */
export async function createAccount({ email, name, department, codeHash, via = 'code' }) {
  requireStore()
  const e = String(email).toLowerCase()
  if (directory().some((u) => u.email === e) || (await findAccount(e))) return false
  const account = clean({ email: e, name, department, codeHash, via, role: 'team', status: 'pending', requestedAt: new Date().toISOString() })
  if (dbReady()) {
    await db('team_members', { method: 'POST', body: toRow(account) })
    return true
  }
  let added = false
  await writeFile((list) => {
    if (list.some((a) => a.email === e)) return list // someone else got there first
    added = true
    const id = Math.max(1000, ...list.map((a) => Number(a.id) || 0)) + 1
    return [...list, { ...account, id }]
  })
  return added
}

/** Change an account's name, status or role. Returns the updated account, or null. */
export async function updateAccount(email, patch) {
  requireStore()
  const e = String(email).toLowerCase()
  const allowed = Object.fromEntries(Object.entries(patch).filter(([k]) => ['name', 'status', 'role', 'decidedAt', 'decidedBy'].includes(k)))
  if (dbReady()) {
    const current = await findAccount(e)
    if (!current) return null
    // Only what changes is sent, so a change made at the same moment (e.g. blocking them) stays
    const COLUMN = { name: 'name', status: 'status', role: 'role', decidedAt: 'decided_at', decidedBy: 'decided_by' }
    const next = clean({ ...current, ...allowed })
    const rows = await db('team_members', { method: 'PATCH', query: { email: `eq.${e}` }, body: Object.fromEntries(Object.keys(allowed).map((k) => [COLUMN[k], next[k]])) })
    return rows[0] ? clean(fromRow(rows[0])) : next
  }
  let updated = null
  await writeFile((list) => list.map((a) => {
    if (String(a.email).toLowerCase() !== e) return a
    updated = clean({ ...a, ...allowed })
    return { ...a, ...allowed }
  }))
  return updated
}

/** Delete an account from the store. */
export async function removeAccount(email) {
  requireStore()
  const e = String(email).toLowerCase()
  if (dbReady()) {
    await db('team_members', { method: 'DELETE', query: { email: `eq.${e}` } })
    return
  }
  await writeFile((list) => list.filter((a) => String(a.email).toLowerCase() !== e))
}

/** The people in GBED_USERS, under the name they chose for themselves if they changed it. */
export async function builtInPeople() {
  const names = await builtInNames()
  return directory().map((u) => ({ ...u, name: names[u.email] || u.name, status: 'active', builtIn: true }))
}

/** Change someone's name. `person` comes from findPerson(). */
export async function renamePerson(person, name) {
  if (person.builtIn) return saveBuiltInName(person.email, name)
  if (!(await updateAccount(person.email, { name }))) throw new HttpError(404, 'No account with that email.')
}

/**
 * Anyone who may sign in: built-in people first, then approved accounts.
 * A built-in entry always wins over a saved account with the same email.
 */
export async function findPerson(email) {
  const e = String(email || '').trim().toLowerCase()
  if (directory().some((u) => u.email === e)) return (await builtInPeople()).find((u) => u.email === e)
  try {
    return await findAccount(e)
  } catch (err) {
    // Not "no such person": that would sign them out or refuse a correct password
    log.error('accounts.lookup_failed', { reason: err.message })
    throw new HttpError(503, 'Can’t reach the database right now. Please try again.')
  }
}

/** Everyone who can sign in right now (built-in + approved accounts). */
export async function activePeople() {
  const builtIn = await builtInPeople()
  let saved = []
  try {
    saved = (await listAccounts()).filter((a) => a.status === 'active' && !builtIn.some((b) => b.email === a.email))
  } catch (err) {
    log.error('accounts.list_failed', { reason: err.message })
  }
  return [...builtIn, ...saved]
}
