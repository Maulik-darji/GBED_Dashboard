import './setup.js'
import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import people, { parseNewPerson } from '../api/admin/people.js'
import login from '../api/_auth/login.js'
import passwordRoute from '../api/_auth/password.js'
import nameRoute from '../api/_auth/name.js'
import session from '../api/_auth/session.js'
import usersRoute from '../api/users.js'
import { copyAccess, pagesFor, readAccess, setRolePage, setUserPage } from '../api/_lib/access.js'
import { createAccount, removeAccount, updateAccount } from '../api/_lib/accounts.js'
import { findUser } from '../api/_lib/config.js'
import { resetRateLimits } from '../api/_lib/rateLimit.js'
import { signToken } from '../api/_lib/session.js'
import { browserPost, call, cookieHeader } from './helpers.js'
import { TEST_USERS } from './setup.js'

beforeEach(() => resetRateLimits())

const as = (who) => `gbed_session=${signToken(findUser(TEST_USERS[who].email))}`
const adminPost = (body) => browserPost(body, { cookie: as('admin') })
const newcomer = { name: 'Asha Verma', email: 'asha@patelinfra.com', department: 'Social media', password: 'Mango-River-482913' }
const signIn = (email, password) => call(login, browserPost({ email, password }))
const setOwn = (cookies, current, password) => call(passwordRoute, browserPost({ current, password }, { cookie: cookieHeader(cookies) }))

describe('parseNewPerson', () => {
  const ok = { name: 'Asha Verma', email: ' Asha@PatelInfra.com ', role: 'team' }
  it('accepts a company email and tidies it', () => {
    assert.deepEqual(parseNewPerson(ok, ['patelinfra.com']), { name: 'Asha Verma', email: 'asha@patelinfra.com', department: '', role: 'team' })
  })
  for (const [name, body] of Object.entries({
    'no name': { ...ok, name: '' },
    'name with markup': { ...ok, name: '<img src=x>' },
    'bad email': { ...ok, email: 'asha' },
    'outside email': { ...ok, email: 'asha@gmail.com' },
    'unknown role': { ...ok, role: 'owner' },
  })) {
    it(`refuses ${name}`, () => assert.throws(() => parseNewPerson(body, ['patelinfra.com']), { status: 400 }))
  }
})

describe('admin adds a person → temporary password → they choose their own', () => {
  let temporary

  it('only admins can add people', async () => {
    assert.equal((await call(people, browserPost({ action: 'add', ...newcomer }))).status, 401)
    assert.equal((await call(people, browserPost({ action: 'add', ...newcomer }, { cookie: as('team') }))).status, 403)
  })

  it('adding gives a temporary password once; only its hash is kept', async () => {
    const res = await call(people, adminPost({ action: 'add', name: newcomer.name, email: newcomer.email, department: newcomer.department, role: 'team' }))
    assert.equal(res.status, 200)
    temporary = res.json.temporaryPassword
    assert.match(temporary, /^[A-Za-z2-9]{4}-[A-Za-z2-9]{4}-[A-Za-z2-9]{4}$/)
    const listed = res.json.people.find((p) => p.email === newcomer.email)
    assert.equal(listed.status, 'active')
    assert.equal(listed.temporary, true)
    assert.equal(listed.codeHash, undefined, 'hash must never reach the browser')
    assert.ok(!res.body.includes('scrypt:'))
    // never in a normal listing
    const list = await call(people, { headers: { cookie: as('admin') } })
    assert.ok(!list.body.includes(temporary))
  })

  it('refuses the same email twice, and a built-in person', async () => {
    assert.equal((await call(people, adminPost({ action: 'add', name: 'Asha Two', email: newcomer.email }))).status, 409)
    assert.equal((await call(people, adminPost({ action: 'add', name: 'Team', email: TEST_USERS.team.email, role: 'team' }))).status, 400) // outside domain in tests
  })

  it('signing in with it works, but only to choose a password', async () => {
    const res = await signIn(newcomer.email, temporary)
    assert.equal(res.status, 200)
    assert.equal(res.json.user.mustChangePassword, true)
    const cookie = cookieHeader(res.cookies)
    assert.equal((await call(usersRoute, { headers: { cookie } })).status, 403, 'other routes refuse until a password is chosen')
    assert.equal((await call(session, { headers: { cookie } })).json.user.mustChangePassword, true)
  })

  it('the new password must follow the rules and the temporary one must be right', async () => {
    const res = await signIn(newcomer.email, temporary)
    assert.equal((await setOwn(res.cookies, 'wrong-temporary', newcomer.password)).status, 401)
    assert.equal((await setOwn(res.cookies, temporary, 'password1')).status, 400)
    assert.equal((await setOwn(res.cookies, temporary, 'Verma-Mango-4829')).status, 400, 'no own name')
    assert.equal((await call(passwordRoute, browserPost({ current: temporary, password: newcomer.password }))).status, 401, 'needs a session')
  })

  it('after choosing a password: old sessions end, the temporary one stops working', async () => {
    const first = await signIn(newcomer.email, temporary)
    const other = await signIn(newcomer.email, temporary) // a second browser
    const done = await setOwn(first.cookies, temporary, newcomer.password)
    assert.equal(done.status, 200)
    assert.equal(done.json.user.mustChangePassword, undefined)
    assert.equal(done.cookies.length, 1, 'a fresh session cookie')
    assert.equal((await call(session, { headers: { cookie: cookieHeader(other.cookies) } })).json.user, null)
    assert.equal((await signIn(newcomer.email, temporary)).status, 401)
    const res = await signIn(newcomer.email, newcomer.password)
    assert.equal(res.status, 200)
    assert.equal(res.json.user.role, 'team')
    assert.ok(res.json.user.pages.includes('planner'))
    assert.ok(!res.json.user.pages.includes('settings'))
    const listed = await call(usersRoute, { headers: { cookie: cookieHeader(res.cookies) } })
    assert.ok(listed.json.users.some((u) => u.email === newcomer.email))
  })

  it('forgot it: reset makes a new temporary password and signs them out', async () => {
    const before = await signIn(newcomer.email, newcomer.password)
    assert.equal((await call(people, browserPost({ action: 'reset-password', email: newcomer.email }, { cookie: as('team') }))).status, 403)
    const res = await call(people, adminPost({ action: 'reset-password', email: newcomer.email }))
    assert.equal(res.status, 200)
    const fresh = res.json.temporaryPassword
    assert.ok(fresh && fresh !== temporary)
    assert.equal((await call(session, { headers: { cookie: cookieHeader(before.cookies) } })).json.user, null)
    assert.equal((await signIn(newcomer.email, newcomer.password)).status, 401, 'the old password stops working')
    const temp = await signIn(newcomer.email, fresh)
    assert.equal(temp.json.user.mustChangePassword, true)
    assert.equal((await setOwn(temp.cookies, fresh, newcomer.password)).status, 200)
  })

  it('built-in people and the admin themself can’t be reset here', async () => {
    assert.equal((await call(people, adminPost({ action: 'reset-password', email: TEST_USERS.team.email }))).status, 400)
    assert.equal((await call(people, adminPost({ action: 'reset-password', email: TEST_USERS.admin.email }))).status, 400)
    const res = await signIn(TEST_USERS.team.email, TEST_USERS.team.password)
    assert.equal((await setOwn(res.cookies, TEST_USERS.team.password, 'Teak-Forest-771205')).status, 400)
  })

  it('a temporary password stops working after it expires', async () => {
    const res = await call(people, adminPost({ action: 'add', name: 'Ravi Shah', email: 'ravi@patelinfra.com' }))
    await updateAccount('ravi@patelinfra.com', { tempExpiresAt: new Date(Date.now() - 1000).toISOString() })
    const late = await signIn('ravi@patelinfra.com', res.json.temporaryPassword)
    assert.equal(late.status, 403)
    assert.equal(late.json.access, 'expired')
    assert.equal(late.cookies.length, 0)
    const listed = (await call(people, { headers: { cookie: as('admin') } })).json.people.find((p) => p.email === 'ravi@patelinfra.com')
    assert.equal(listed.temporaryExpired, true)
    await call(people, adminPost({ action: 'remove', email: 'ravi@patelinfra.com' }))
  })

  it('built-in people and the admin themself cannot be changed', async () => {
    assert.equal((await call(people, adminPost({ action: 'deny', email: TEST_USERS.team.email }))).status, 400)
    assert.equal((await call(people, adminPost({ action: 'role', email: TEST_USERS.admin.email, role: 'team' }))).status, 400)
  })

  it('blocking ends their session at once', async () => {
    const signedIn = await signIn(newcomer.email, newcomer.password)
    await call(people, adminPost({ action: 'deny', email: newcomer.email }))
    const res = await call(session, { headers: { cookie: cookieHeader(signedIn.cookies) } })
    assert.equal(res.json.user, null)
    assert.equal((await signIn(newcomer.email, newcomer.password)).json.access, 'denied')
    await call(people, adminPost({ action: 'approve', email: newcomer.email }))
  })
})

describe('page access: role rule + per-person exceptions', () => {
  const pagesOf = async (email, password) => (await call(login, browserPost({ email, password }))).json.user.pages

  it('a role rule applies to everyone in the role', async () => {
    await call(people, adminPost({ action: 'role-page', role: 'team', page: 'researcher', on: false }))
    assert.ok(!(await pagesOf(newcomer.email, newcomer.password)).includes('researcher'))
    assert.ok(!(await pagesOf(TEST_USERS.team.email, TEST_USERS.team.password)).includes('researcher'))
  })

  it('a per-person rule beats the role, for that person only', async () => {
    await call(people, adminPost({ action: 'user-page', email: newcomer.email, page: 'researcher', value: true }))
    await call(people, adminPost({ action: 'user-page', email: newcomer.email, page: 'planner', value: false }))
    const mine = await pagesOf(newcomer.email, newcomer.password)
    assert.ok(mine.includes('researcher'))
    assert.ok(!mine.includes('planner'))
    const other = await pagesOf(TEST_USERS.team.email, TEST_USERS.team.password)
    assert.ok(!other.includes('researcher'))
    assert.ok(other.includes('planner'))
  })

  it('null puts the person back on the role rule', async () => {
    await call(people, adminPost({ action: 'user-page', email: newcomer.email, page: 'researcher', value: null }))
    assert.ok(!(await pagesOf(newcomer.email, newcomer.password)).includes('researcher'))
    await call(people, adminPost({ action: 'role-page', role: 'team', page: 'researcher', on: true }))
  })

  it('Settings can never be given to a non-admin', async () => {
    assert.equal((await call(people, adminPost({ action: 'user-page', email: newcomer.email, page: 'settings', value: true }))).status, 400)
    assert.equal((await call(people, adminPost({ action: 'role-page', role: 'team', page: 'settings', on: true }))).status, 400)
    assert.equal((await call(people, adminPost({ action: 'role-page', role: 'admin', page: 'planner', on: false }))).status, 400)
  })

  it('deleting a person removes their account and exceptions', async () => {
    assert.equal((await call(people, adminPost({ action: 'remove', email: newcomer.email }))).status, 200)
    const list = await call(people, { headers: { cookie: as('admin') } })
    assert.ok(!list.json.people.some((p) => p.email === newcomer.email))
    assert.equal(list.json.access.users[newcomer.email], undefined)
    assert.equal((await call(login, browserPost({ email: newcomer.email, password: newcomer.password }))).status, 401)
  })
})

describe('apply one person\'s access to others (copy-access)', () => {
  const src = { email: 'src@test.patelinfra.com', role: 'team' }
  const a = 'a@test.patelinfra.com'
  const b = 'b@test.patelinfra.com'
  const later = 'later@test.patelinfra.com'
  const members = [src.email, a, b]
  const pages = async (email) => (await pagesFor({ email, role: 'team' }, await readAccess())).sort()
  const all = ['master', 'home', 'approvals', 'researcher', 'poster', 'media', 'posts', 'planner']

  beforeEach(async () => {
    // start clean: team role has every page, nobody has own settings
    for (const p of all) await setRolePage('team', p, true)
    for (const e of [...members, later]) for (const p of all) await setUserPage(e, p, null)
    // the source person: only Master Home and Approvals
    for (const p of all) if (!['master', 'approvals'].includes(p)) await setUserPage(src.email, p, false)
  })

  it('changing one person changes nobody else', async () => {
    assert.deepEqual(await pages(src.email), ['approvals', 'master'])
    assert.equal((await pages(a)).length, all.length)
    assert.equal((await pages(later)).length, all.length)
  })

  it('1. all members get exactly the same pages; new joiners unchanged', async () => {
    await copyAccess(src, members, [a, b], false)
    assert.deepEqual(await pages(a), ['approvals', 'master'])
    assert.deepEqual(await pages(b), ['approvals', 'master'])
    assert.equal((await pages(later)).length, all.length)
  })

  it('2. new joiners only; members today keep what they have', async () => {
    await setUserPage(a, 'media', false) // a had their own setting
    const before = await pages(a)
    await copyAccess(src, members, [], true)
    assert.deepEqual(await pages(later), ['approvals', 'master'])
    assert.deepEqual(await pages(a), before)
    assert.equal((await pages(b)).length, all.length)
  })

  it('3. all except: the left-out person keeps what they have', async () => {
    await copyAccess(src, members, [a], true) // b left out, plus new joiners
    assert.deepEqual(await pages(a), ['approvals', 'master'])
    assert.deepEqual(await pages(later), ['approvals', 'master'])
    assert.equal((await pages(b)).length, all.length)
  })

  it('needs someone to apply to', async () => {
    await assert.rejects(async () => copyAccess(src, members, [], false), { status: 400 })
  })

  it('the admin route: only admins, and "except" needs someone ticked', async () => {
    const team = TEST_USERS.team.email
    assert.equal((await call(people, browserPost({ action: 'copy-access', email: team, to: 'all' }, { cookie: as('team') }))).status, 403)
    assert.equal((await call(people, adminPost({ action: 'copy-access', email: team, to: 'except', except: [] }))).status, 400)
    assert.equal((await call(people, adminPost({ action: 'copy-access', email: team, to: 'sideways' }))).status, 400)
  })
})

describe('changing your own name', () => {
  const rename = (cookie, name) => call(nameRoute, browserPost({ name }, { cookie }))
  const nameOf = async (cookie) => (await call(session, { headers: { cookie } })).json.user.name

  it('a built-in person: saved, and shown everywhere', async () => {
    const res = await rename(as('team'), '  Maya   Patel ')
    assert.equal(res.status, 200)
    assert.equal(res.json.user.name, 'Maya Patel')
    assert.equal(await nameOf(as('team')), 'Maya Patel')
    const email = TEST_USERS.team.email
    assert.equal((await call(usersRoute, { headers: { cookie: as('admin') } })).json.users.find((u) => u.email === email).name, 'Maya Patel')
    assert.equal((await call(people, { headers: { cookie: as('admin') } })).json.people.find((p) => p.email === email).name, 'Maya Patel')
    assert.equal(await nameOf(as('admin')), 'Test Admin', 'nobody else changes')
  })

  it('an added account', async () => {
    const email = 'rename.me@test.patelinfra.com'
    await createAccount({ email, name: 'Old Name' })
    const saved = await updateAccount(email, { status: 'active' })
    const cookie = `gbed_session=${signToken(saved)}`
    assert.equal((await rename(cookie, 'New Name')).status, 200)
    assert.equal(await nameOf(cookie), 'New Name')
    await removeAccount(email)
  })

  it('nobody can rename someone else, admins included', async () => {
    const email = TEST_USERS.team.email
    const teamName = async () => (await call(usersRoute, { headers: { cookie: as('admin') } })).json.users.find((u) => u.email === email).name
    const before = await teamName()
    // Another person's email in the request is ignored: only the sender's own name changes
    const res = await call(nameRoute, browserPost({ name: 'Boss Person', email }, { cookie: as('admin') }))
    assert.equal(res.json.user.email, TEST_USERS.admin.email)
    assert.equal(await teamName(), before)
    assert.equal((await call(people, adminPost({ action: 'rename', email, name: 'Changed' }))).status, 400)
    // Nor can a name be slipped into another admin action
    await call(people, adminPost({ action: 'role', email, role: 'team', name: 'Changed' }))
    assert.equal(await teamName(), before)
    await rename(as('admin'), 'Test Admin')
  })

  it('refuses no sign-in, bad names and a name someone else has', async () => {
    assert.equal((await call(nameRoute, browserPost({ name: 'Asha' }))).status, 401)
    for (const bad of ['', 'A', '<b>Asha</b>', 'x'.repeat(81), 42]) assert.equal((await rename(as('team'), bad)).status, 400, String(bad))
    assert.equal((await rename(as('team'), 'test ADMIN')).status, 409)
  })
})
