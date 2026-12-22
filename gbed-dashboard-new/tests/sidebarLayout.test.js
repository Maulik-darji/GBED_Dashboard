import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { createServer } from 'vite'

describe('moving sidebar items', () => {
  let m
  let vite
  let layout
  const storage = { 'gbed-sidebar-layout': JSON.stringify({ top: ['platform'], middle: ['home', 'media', 'planner'], bottom: ['user'] }) }
  before(async () => {
    globalThis.localStorage = { getItem: (k) => storage[k] ?? null, setItem: (k, v) => { storage[k] = v }, removeItem() {} }
    vite = await createServer({ configFile: false, server: { middlewareMode: true, ws: false }, optimizeDeps: { noDiscovery: true }, cacheDir: 'node_modules/.vite-tests', appType: 'custom', logLevel: 'error' })
    m = await vite.ssrLoadModule('/src/store/sidebarLayoutStore.js')
    m.useSidebarLayout.getState().reset()
    layout = m.useSidebarLayout.getState().layout
  })
  after(async () => {
    await vite?.close()
    delete globalThis.localStorage
  })

  it('has no Media Collector', () => assert.ok(!Object.values(layout).flat().includes('media')))

  it('moves an item in front of another, and to the end', () => {
    assert.deepEqual(m.arrange(layout, 'settings', 'middle', 'master').middle.slice(0, 2), ['settings', 'master'])
    assert.equal(m.arrange(layout, 'master', 'middle', null).middle.at(-1), 'master')
    assert.deepEqual(m.arrange(layout, 'planner', 'bottom', 'create').bottom, ['planner', 'create', 'notifications', 'user'])
  })

  it('keeps every part once and the heading in place', () => {
    const next = m.arrange(layout, 'poster', 'top', 'platform')
    assert.deepEqual(Object.values(next).flat().sort(), Object.values(layout).flat().sort())
    assert.equal(next.middle.indexOf('title:ai'), layout.middle.indexOf('title:ai'))
    assert.deepEqual(m.arrange(layout, 'gap', 'top', null), layout)
  })

  it('steps past hidden items and into the next area', () => {
    const seen = (p) => p !== 'home'
    assert.deepEqual(m.stepped(layout, 'approvals', -1, seen).middle.slice(0, 3), ['approvals', 'master', 'home'])
    assert.deepEqual(m.stepped(layout, 'master', -1).top, ['platform', 'company', 'master'])
    assert.equal(m.stepped(layout, 'settings', 1).bottom[0], 'settings')
    assert.deepEqual(m.stepped(layout, 'platform', -1), layout)
  })

  it('knows when the order was changed', () => {
    assert.equal(m.isRearranged(layout), false)
    assert.equal(m.isRearranged(m.stepped(layout, 'master', 1)), true)
  })
})
