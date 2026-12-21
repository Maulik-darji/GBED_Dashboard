import './setup.js'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import ai from '../api/ai.js'
import auth from '../api/auth.js'
import linkedin from '../api/social/linkedin.js'
import { call } from './helpers.js'

const api = new URL('../api/', import.meta.url)
const served = (dir = '') => readdirSync(new URL(dir, api), { withFileTypes: true }).flatMap((f) => {
  if (f.name.startsWith('_') || f.name.startsWith('.')) return []
  if (f.isDirectory()) return served(`${dir}${f.name}/`)
  return f.name.endsWith('.js') ? [dir + f.name] : []
})

const GROUPS = [
  ['auth', auth, ['login', 'logout', 'name', 'providers', 'session', 'signup', 'entra/start', 'entra/callback']],
  ['ai', ai, ['draft', 'plan']],
  ['social/linkedin', linkedin, ['callback', 'connect', 'disconnect']],
]

describe('grouped routes', () => {
  // Vercel may hand over the address the visitor used, or the rewritten one
  for (const [prefix, handler, names] of GROUPS) {
    it(`/api/${prefix}/... finds every route by address and by ?route=`, async () => {
      for (const name of names) {
        const byPath = (await call(handler, { url: `/api/${prefix}/${name}` })).status
        const byQuery = (await call(handler, { url: `/api/${prefix}?route=${name}` })).status
        assert.notEqual(byPath, 404, `${prefix}/${name}`)
        assert.equal(byQuery, byPath, `?route=${name}`)
      }
    })
    it(`/api/${prefix} answers 404 to anything else`, async () => {
      for (const url of [`/api/${prefix}`, `/api/${prefix}/`, `/api/${prefix}/nope`, `/api/${prefix}/constructor`, `/api/${prefix}?route=../users`]) {
        assert.equal((await call(handler, { url })).status, 404, url)
      }
    })
  }
})

describe('Vercel Hobby limits', () => {
  it('has at most 12 functions', () => {
    assert.ok(served().length <= 12, `${served().length} functions: ${served().join(', ')}`)
  })
  it('sends each grouped prefix to its one function', () => {
    const { rewrites } = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'))
    for (const [prefix] of GROUPS) {
      assert.ok(rewrites.some((r) => r.source === `/api/${prefix}/(.*)` && r.destination === `/api/${prefix}?route=$1`), prefix)
    }
  })
})
