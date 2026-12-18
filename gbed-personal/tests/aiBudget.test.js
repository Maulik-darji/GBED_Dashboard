import './setup.js'
import assert from 'node:assert/strict'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, it } from 'node:test'
import { searchWeb, writeJson } from '../api/_lib/ai.js'
import { budgetStatus, costOf, reserve } from '../api/_lib/aiBudget.js'

const realFetch = globalThis.fetch
const usageFile = process.env.AI_USAGE_FILE
const ask = { system: 'S', prompt: 'P', schema: { type: 'object' } }
let calls = 0
const provider = (reply) => { globalThis.fetch = async (...args) => { calls += 1; return reply(...args) } }
const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } })
const groqOk = (usage) => () => json({ model: 'm', usage, choices: [{ message: { content: '{"ok":true}' } }] })

beforeEach(() => { calls = 0; rmSync(usageFile, { force: true }); process.env.GROQ_API_KEY = 'test-key' })
afterEach(() => {
  globalThis.fetch = realFetch
  for (const k of ['GROQ_API_KEY', 'ANTHROPIC_API_KEY', 'ANTHROPIC_MODEL', 'AI_DAILY_LIMIT_INR', 'AI_MONTHLY_LIMIT_INR']) delete process.env[k]
})

describe('AI spending limit', () => {
  it('counts what was really used', async () => {
    provider(groqOk({ prompt_tokens: 1000, completion_tokens: 1000 }))
    await writeJson(ask)
    const { dayInr, monthInr, dayCalls } = await budgetStatus()
    assert.ok(Math.abs(dayInr - 0.1248) < 1e-9, String(dayInr)) // $0.00104 × 120
    assert.equal(monthInr, dayInr)
    assert.equal(dayCalls, 1)
  })

  it('sends nothing once the day, month or request limit would be passed', async () => {
    provider(groqOk({ prompt_tokens: 1, completion_tokens: 1 }))
    process.env.AI_DAILY_LIMIT_INR = '0'
    await assert.rejects(writeJson(ask), { status: 429, message: /Today’s AI spending limit/ })
    process.env.AI_DAILY_LIMIT_INR = '500'
    process.env.AI_MONTHLY_LIMIT_INR = '0.1'
    await assert.rejects(writeJson(ask), { status: 429, message: /This month/ })
    delete process.env.AI_MONTHLY_LIMIT_INR
    await writeJson(ask)
    const saved = JSON.parse(readFileSync(usageFile, 'utf8'))
    writeFileSync(usageFile, JSON.stringify({ ...saved, dayCalls: 500 }))
    await assert.rejects(writeJson(ask), { status: 429, message: /AI requests/ })
    assert.equal(calls, 1)
  })

  it('stops a runaway loop, also when many run at once', async () => {
    provider(groqOk(undefined)) // the real cost stays unknown, so the highest counts
    process.env.AI_DAILY_LIMIT_INR = '5'
    const results = await Promise.allSettled(Array.from({ length: 60 }, () => writeJson(ask)))
    const sent = results.filter((r) => r.status === 'fulfilled').length
    assert.ok(sent > 0 && sent < 10, String(sent))
    assert.equal(calls, sent)
    assert.ok((await budgetStatus()).dayInr <= 5)
  })

  it('stops AI when the total cannot be read', async () => {
    provider(groqOk({}))
    for (const bad of ['not json', JSON.stringify({ ...(await budgetStatus()), day: new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }), dayInr: 'x' })]) {
      writeFileSync(usageFile, bad)
      await assert.rejects(writeJson(ask), { status: 502, message: /could not be checked/ })
    }
    assert.equal(calls, 0)
  })

  it('never reads a wrong setting as "no limit"', async () => {
    for (const [set, limit] of [['unlimited', 5000], ['5,000', 5000], ['-1', 5000], ['Infinity', 5000], ['999999999', 100000], ['', 5000]]) {
      process.env.AI_MONTHLY_LIMIT_INR = set
      assert.equal((await budgetStatus()).monthLimitInr, limit, set)
    }
  })

  it('starts again on a new day and month', async () => {
    writeFileSync(usageFile, JSON.stringify({ day: '2020-01-01', month: '2020-01', dayInr: 1e6, monthInr: 1e6, dayCalls: 1e6 }))
    assert.equal((await budgetStatus()).monthInr, 0)
    await reserve(0.01)
    assert.ok(Math.abs((await budgetStatus()).dayInr - 1.2) < 1e-9)
  })

  it('a refused request is free, a lost one is not', async () => {
    provider(() => json({ error: { message: 'bad key' } }, 401))
    await assert.rejects(writeJson(ask), /refused/)
    assert.equal((await budgetStatus()).dayInr, 0)
    provider(() => { throw new Error('timeout') })
    await assert.rejects(writeJson(ask), /Could not reach/)
    assert.ok((await budgetStatus()).dayInr > 0)
  })

  it('stops asking after three short waits', async (t) => {
    t.mock.method(globalThis, 'setTimeout', (run) => { queueMicrotask(run); return 0 })
    provider(() => json({ error: { message: 'slow down' } }, 429, { 'retry-after': '1' }))
    await assert.rejects(writeJson({ ...ask, onWait: () => {} }), { status: 429 })
    assert.equal(calls, 4)
  })

  it('a web search counts its pages and fee', async () => {
    provider(() => new Response(['{"choices":[{"delta":{"content":"Fact"}}]}', '{"choices":[],"usage":{"prompt_tokens":10000,"completion_tokens":500}}'].map((l) => `data: ${l}\n\n`).join('')))
    assert.equal(await searchWeb('Q'), 'Fact')
    assert.ok(Math.abs((await budgetStatus()).dayInr - (costOf('openai/gpt-oss-20b', 10000, 500) + 0.05) * 120) < 1e-9)
  })

  it('an unlisted model counts as an expensive one', () => {
    assert.equal(costOf('some/new-model', 1e6, 0), 16)
  })
})

describe('AI spending limit with Claude', () => {
  beforeEach(() => { delete process.env.GROQ_API_KEY; process.env.ANTHROPIC_API_KEY = 'test-key' })
  const message = (usage) => () => json({ id: 'm', type: 'message', role: 'assistant', model: 'claude-opus-5-5', stop_reason: 'end_turn', content: [{ type: 'text', text: '{"ok":true}' }], usage })

  it('counts every model that answered', async () => {
    provider(message({ input_tokens: 1000, output_tokens: 1000, iterations: [
      { type: 'message', model: 'claude-opus-5-5', input_tokens: 1000, output_tokens: 1000 },
      { type: 'fallback_message', model: 'claude-opus-5', input_tokens: 1000, output_tokens: 1000 },
    ] }))
    await writeJson(ask)
    assert.ok(Math.abs((await budgetStatus()).dayInr - 0.054 * 120) < 1e-9)
  })

  it('is never retried behind the limit’s back', async () => {
    provider(() => json({ type: 'error', error: { type: 'api_error', message: 'x' } }, 500))
    await assert.rejects(writeJson(ask), { status: 502 })
    assert.equal(calls, 1)
  })

  it('sends nothing over the limit', async () => {
    provider(message({ input_tokens: 1, output_tokens: 1 }))
    process.env.AI_DAILY_LIMIT_INR = '10'
    await assert.rejects(writeJson(ask), { status: 429 })
    assert.equal(calls, 0)
  })
})
