import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { createServer } from 'vite'

// Demo data is read once, when the modules load. Vite loads them, as in the browser.
describe('demo numbers follow the company', () => {
  let m
  let vite
  before(async () => {
    globalThis.localStorage = { getItem: (k) => (k === 'gbed-demo-data' ? 'on' : null), setItem() {}, removeItem() {} }
    vite = await createServer({ configFile: false, server: { middlewareMode: true, ws: false }, optimizeDeps: { noDiscovery: true }, cacheDir: 'node_modules/.vite-tests', appType: 'custom', logLevel: 'error' })
    const [companies, planner, analytics, audits] = await Promise.all(['config/companies', 'data/planner', 'services/socialAnalytics', 'services/homeStats'].map((f) => vite.ssrLoadModule(`/src/${f}.js`)))
    m = { ...companies, ...planner, ...analytics, ...audits }
  })
  after(async () => {
    await vite?.close()
    delete globalThis.localStorage
  })
  const totals = (id) => m.socialOverview({ companyIds: m.companiesIn(id), posts: m.uploadCycle, days: 28 }).totals

  it('gives every company its own posts, followers and audits', () => {
    const ids = m.groupCompanies.map((c) => c.id)
    for (const id of ids) {
      assert.ok(totals(id).followers > 0, id)
      assert.ok(m.auditStats(id).totalChecks > 0, id)
    }
    assert.equal(new Set(ids.map((id) => totals(id).views)).size, ids.length)
    assert.equal(new Set(m.uploadCycle.map((p) => p.id)).size, m.uploadCycle.length)
    assert.equal(m.uploadCycle.length, 53)
  })

  it('adds every company up for the parent', () => {
    const others = m.groupCompanies.map((c) => m.socialOverview({ companyIds: [c.id], posts: m.uploadCycle, days: 28 }).totals)
    assert.equal(totals('group').followers, others.reduce((n, t) => n + t.followers, 0))
    const stats = m.auditStats('group')
    assert.ok(stats.open > m.auditStats('pil').open)
    assert.equal(m.auditHistory('group', stats).open.at(-1), stats.open)
  })
})
