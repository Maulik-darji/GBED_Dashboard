import './setup.js'
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { hashSecret, safeEqual, verifySecret } from '../api/_lib/crypto.js'

describe('code hashing (api/_lib/crypto.js)', () => {
  it('accepts the right code and refuses a wrong one', async () => {
    const stored = await hashSecret('482913')
    assert.match(stored, /^scrypt:[\w-]+:[\w-]+$/)
    assert.equal(await verifySecret('482913', stored), true)
    assert.equal(await verifySecret('482914', stored), false)
  })

  it('salts every hash, so the same code never gives the same hash', async () => {
    assert.notEqual(await hashSecret('111111'), await hashSecret('111111'))
  })

  it('refuses when there is no hash or a malformed one (unknown user)', async () => {
    for (const stored of [undefined, null, '', 'plain-text', 'scrypt:only-two', 'md5:a:b']) {
      assert.equal(await verifySecret('123456', stored), false, `stored=${stored}`)
    }
  })

  it('takes about as long for an unknown user as for a known one (no timing leak)', async () => {
    const stored = await hashSecret('123456')
    const time = async (fn) => { const t = performance.now(); await fn(); return performance.now() - t }
    const known = await time(() => verifySecret('000000', stored))
    const unknown = await time(() => verifySecret('000000', undefined))
    assert.ok(unknown > known * 0.5, `unknown ${unknown.toFixed(0)}ms vs known ${known.toFixed(0)}ms`)
  })

  it('safeEqual compares without throwing on different lengths', () => {
    assert.equal(safeEqual('abc', 'abc'), true)
    assert.equal(safeEqual('abc', 'abd'), false)
    assert.equal(safeEqual('abc', 'abcd'), false)
  })
})
