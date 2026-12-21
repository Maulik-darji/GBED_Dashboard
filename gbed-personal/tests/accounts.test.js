import './setup.js'
import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import people from '../api/admin/people.js'
import login from '../api/_auth/login.js'
import nameRoute from '../api/_auth/name.js'
import session from '../api/_auth/session.js'
import signup, { parseSignupBody } from '../api/_auth/signup.js'
import usersRoute from '../api/users.js'
import { copyAccess, pagesFor, readAccess, setRolePage, setUserPage } from '../api/_lib/access.js'
import { createAccount, removeAccount, updateAccount } from '../api/_lib/accounts.js'
import { findUser } from '../api/_lib/config.js'
import { resetRateLimits } from '../api/_lib/rateLimit.js'
import { signToken } from '../api/_lib/session.js'
import { browserPost, call, cookieHeader } from './helpers.js'
import { TEST_USERS } from './setup.js'

beforeEach(() => resetRateLimits())

const as = (who) => `gbed_personal_session=${signToken(findUser(TEST_USERS[who].email))}`
const adminPost = (body) => browserPost(body, { cookie: as('admin') })
const newcomer = { name: 'Asha Verma', email: 'asha@test.patelinfra.com', department: 'Social media', password: 'Mango-River-482913' }

describe('parseSignupBody', () => {
  it('accepts a normal request', () => {
    assert.deepEqual(parseSignupBody({ ...newcomer, email: ' Asha@Test.PatelInfra.com ' }), { ...newcomer })
  })
  for (const [name, body] of Object.entries({
    'no name': { ...newcomer, name: '' },
    'name with markup': { ...newcomer, name: '<img src=x>' },
    'bad email': { ...newcomer, email: 'asha' },
    'short password': { ...newcomer, password: '12345' },
    'easy password': { ...newcomer, password: 'password1' },
    'password as a number': { ...newcomer, password: 48291312 },
    'password with no uppercase letter': { ...newcomer, password: 'mango-river-482913' },
    'password with no number': { ...newcomer, password: 'Mango-River-Stone' },
    'password with no symbol': { ...newcomer, password: 'MangoRiver482913' },
    'password with their own name': { ...newcomer, password: 'Verma-Mango-4829' },
    'common password with extras': { ...newcomer, password: 'Password@123' },
    'password of repeats': { ...newcomer, password: 'Aaaaaaa#1' },
  })) {
    it(`refuses ${name}`, () => assert.throws(() => parseSignupBody(body), { status: 400 }))
  }
})

describe('sign up → admin approval → sign in', () => {
  it('saves the request, and the person cannot sign in yet', async () => {
    assert.equal((await call(signup, browserPost(newcomer))).status, 202)
    const res = await call(login, browserPost({ email: newcomer.email, password: newcomer.password }))
    assert.equal(res.status, 403)
    assert.equal(res.json.access, 'pending')
    assert.equal(res.cookies.length, 0)
  })

  it('does not say "pending" to someone with the wrong password', async () => {
    const res = await call(login, browserPost({ email: newcomer.email, password: 'wrong-password-1' }))
    assert.equal(res.status, 401)
  })

  it('gives the same reply when the email is already taken', async () => {
    const again = await call(signup, browserPost({ ...newcomer, password: 'Teak-Forest-771205' }))
    const builtIn = await call(signup, browserPost({ ...newcomer, email: TEST_USERS.team.email }))
    assert.equal(again.status, 202)
    assert.equal(builtIn.status, 202)
    // the original password still works; the second request changed nothing
    assert.equal((await call(login, browserPost({ email: newcomer.email, password: 'Teak-Forest-771205' }))).status, 401)
  })

  it('only admins can see and decide requests', async () => {
    assert.equal((await call(people)).status, 401)
    assert.equal((await call(people, { headers: { cookie: as('team') } })).status, 403)
    assert.equal((await call(people, browserPost({ action: 'approve', email: newcomer.email }, { cookie: as('team') }))).status, 403)
    const list = await call(people, { headers: { cookie: as('admin') } })
    assert.equal(list.status, 200)
    const req = list.json.people.find((p) => p.email === newcomer.email)
    assert.equal(req.status, 'pending')
    assert.equal(req.codeHash, undefined, 'hash must never reach the browser')
    assert.ok(!list.body.includes('scrypt:'))
  })

  it('built-in people and the admin themself cannot be changed', async () => {
    assert.equal((await call(people, adminPost({ action: 'deny', email: TEST_USERS.team.email }))).status, 400)
    assert.equal((await call(people, adminPost({ action: 'role', email: TEST_USERS.admin.email, role: 'team' }))).status, 400)
  })

  it('after approval the person signs in, with the role the admin chose', async () => {
    assert.equal((await call(people, adminPost({ action: 'approve', email: newcomer.email, role: 'team' }))).status, 200)
    const res = await call(login, browserPost({ email: newcomer.email, password: newcomer.password }))
    assert.equal(res.status, 200)
    assert.equal(res.json.user.role, 'team')
    assert.ok(res.json.user.pages.includes('planner'))
    assert.ok(!res.json.user.pages.includes('settings'))
    const listed = await call(usersRoute, { headers: { cookie: cookieHeader(res.cookies) } })
    assert.ok(listed.json.users.some((u) => u.email === newcomer.email))
  })

  it('blocking ends their session at once', async () => {
    const signedIn = await call(login, browserPost({ email: newcomer.email, password: newcomer.password }))
    await call(people, adminPost({ action: 'deny', email: newcomer.email }))
    const res = await call(session, { headers: { cookie: cookieHeader(signedIn.cookies) } })
    assert.equal(res.json.user, null)
    assert.equal((await call(login, browserPost({ email: newcomer.email, password: newcomer.password }))).json.access, 'denied')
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
  const all = ['master', 'home', 'approvals', 'publisher', 'researcher', 'poster', 'media', 'posts', 'planner']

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
    const cookie = `gbed_personal_session=${signToken(saved)}`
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
