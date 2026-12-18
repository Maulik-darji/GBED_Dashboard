import './setup.js'
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createLogger, maskEmail } from '../api/_lib/log.js'
import { limit, resetRateLimits } from '../api/_lib/rateLimit.js'
import { safeUrl } from '../src/utils/safeUrl.js'

describe('logging (api/_lib/log.js)', () => {
  it('masks emails', () => {
    assert.equal(maskEmail('priya.shah@patelinfra.com'), 'pr***@patelinfra.com')
    assert.equal(maskEmail('not-an-email'), '***')
  })

  it('never writes secret-looking fields', () => {
    const lines = []
    const original = console.log
    process.env.LOG_LEVEL = 'info'
    console.log = (line) => lines.push(line)
    try {
      createLogger({ requestId: 'r1' }).info('test.event', { code: '123456', codeHash: 'scrypt:x', apiKey: 'k', cookie: 'c', email: 'a@b.com' })
    } finally {
      console.log = original
      process.env.LOG_LEVEL = 'silent'
    }
    const out = lines.join('\n')
    for (const secret of ['123456', 'scrypt:x', '"k"', '"c"']) assert.ok(!out.includes(secret), `leaked ${secret}`)
    assert.ok(out.includes('test.event') && out.includes('r1'))
  })
})

describe('rate limiting (api/_lib/rateLimit.js)', () => {
  it('allows up to the limit, then blocks with Retry-After', async () => {
    resetRateLimits()
    for (let i = 0; i < 3; i++) await limit('t', 'id', 3, 60)
    await assert.rejects(limit('t', 'id', 3, 60), (e) => e.status === 429 && Number(e.headers['Retry-After']) > 0 && /Try again in \d+ (min|s)/.test(e.message))
    await limit('t', 'someone-else', 3, 60) // other ids are not affected
  })
})

describe('safeUrl (src/utils/safeUrl.js)', () => {
  it('keeps http(s) links', () => {
    assert.equal(safeUrl('https://www.linkedin.com/company/x'), 'https://www.linkedin.com/company/x')
  })
  it('blocks links that could run code', () => {
    for (const bad of ['javascript:alert(1)', ' JaVaScRiPt:alert(1)', 'data:text/html,<script>', 'vbscript:x', '', null, undefined]) {
      assert.equal(safeUrl(bad), undefined, String(bad))
    }
  })
})

describe('waitText', () => {
  it('says how long to wait, in minutes and seconds', async () => {
    const { waitText } = await import('../api/_lib/rateLimit.js')
    assert.equal(waitText(40), '40 s')
    assert.equal(waitText(60), '1 min')
    assert.equal(waitText(845), '14 min 5 s')
    assert.equal(waitText(0.2), '1 s')
  })
})
