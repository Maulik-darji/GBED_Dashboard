import './setup.js'
import assert from 'node:assert/strict'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, it } from 'node:test'
import { aiMissing, aiProvider, searchWeb, writeJson } from '../api/_lib/ai.js'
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
  for (const k of ['GROQ_API_KEY', 'ANTHROPIC_API_KEY', 'ANTHROPIC_MODEL', 'AI_PROVIDER', 'AI_DAILY_LIMIT_INR', 'AI_MONTHLY_LIMIT_INR']) delete process.env[k]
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
    process.env.AI_DAILY_LIMIT_INR = '0.5' // Haiku: under a rupee a request
    await assert.rejects(writeJson(ask), { status: 429 })
    assert.equal(calls, 0)
  })
})

describe('Choosing the AI with AI_PROVIDER', () => {
  const claudeOk = () => json({ id: 'm', type: 'message', role: 'assistant', model: 'claude-opus-5-5', stop_reason: 'end_turn', content: [{ type: 'text', text: '{"ok":true}' }], usage: { input_tokens: 1, output_tokens: 1 } })
  beforeEach(() => { process.env.ANTHROPIC_API_KEY = 'test-key' })

  it('uses Groq when it is not set', () => {
    assert.equal(aiProvider(), 'groq')
  })

  it('uses Claude when set to claude, with both keys', async () => {
    process.env.AI_PROVIDER = 'Claude'
    let url = ''
    provider((u) => { url = String(u); return claudeOk() })
    const reply = await writeJson(ask)
    assert.equal(reply.provider, 'anthropic')
    assert.match(url, /anthropic\.com/)
  })

  it('uses Groq when set to groq', async () => {
    process.env.AI_PROVIDER = 'groq'
    provider(groqOk({ prompt_tokens: 1, completion_tokens: 1 }))
    assert.equal((await writeJson(ask)).provider, 'groq')
  })

  it('does not switch when the chosen key is missing', async () => {
    process.env.AI_PROVIDER = 'claude'
    delete process.env.ANTHROPIC_API_KEY
    assert.equal(aiProvider(), '')
    assert.equal(aiMissing(), 'ANTHROPIC_API_KEY')
    await assert.rejects(writeJson(ask), { status: 503, message: /ANTHROPIC_API_KEY/ })
  })

  it('turns AI off for an unknown value', () => {
    process.env.AI_PROVIDER = 'gemini'
    assert.equal(aiProvider(), '')
    assert.equal(aiMissing(), 'AI_PROVIDER')
  })

  it('still searches with Groq when Claude writes', async () => {
    process.env.AI_PROVIDER = 'claude'
    provider(() => new Response('data: {"choices":[{"delta":{"content":"Fact https://example.com/f"}}]}\n\ndata: [DONE]\n\n', { headers: { 'content-type': 'text/event-stream' } }))
    assert.match(await searchWeb('Q'), /Fact/)
  })
})

describe('Claude’s default model and credit left', () => {
  const spendFile = process.env.CLAUDE_SPEND_FILE
  beforeEach(() => { delete process.env.GROQ_API_KEY; process.env.ANTHROPIC_API_KEY = 'test-key'; rmSync(spendFile, { force: true }) })
  afterEach(() => { for (const k of ['CLAUDE_CREDIT_USD', 'CLAUDE_CREDIT_SINCE', 'ANTHROPIC_EFFORT']) delete process.env[k] })
  const reply = (usage) => json({ id: 'm', type: 'message', role: 'assistant', model: 'claude-haiku-5-5', stop_reason: 'end_turn', content: [{ type: 'text', text: '{"ok":true}' }], usage })

  it('uses the cheapest model, Haiku 5.5, at low effort, with no fallback model', async () => {
    let sent
    provider(async (_url, init) => { sent = JSON.parse(init.body); return reply({ input_tokens: 1, output_tokens: 1 }) })
    await writeJson(ask)
    assert.equal(sent.model, 'claude-haiku-5-5')
    assert.equal(sent.output_config.effort, 'low')
    assert.equal(sent.fallbacks, undefined)
  })

  it('counts what Claude cost and works out the credit left', async () => {
    const { claudeCredit } = await import('../api/_lib/claudeSpend.js')
    provider(() => reply({ input_tokens: 0, output_tokens: 1_000_000 })) // $0.50 each
    await writeJson(ask)
    await writeJson(ask)
    assert.deepEqual(await claudeCredit(), { usedUsd: 1, creditUsd: null, leftUsd: null, since: null })
    process.env.CLAUDE_CREDIT_USD = '100'
    assert.equal((await claudeCredit()).leftUsd, 99)
    process.env.CLAUDE_CREDIT_SINCE = '2999-01-01' // credit set after this spending: none of it counts
    assert.equal((await claudeCredit()).leftUsd, 100)
  })

  it('charges Haiku’s long-prompt price above 100,000 tokens', () => {
    assert.ok(Math.abs(costOf('claude-haiku-5-5', 200_000, 0) - 0.1) < 1e-12)
    assert.ok(Math.abs(costOf('claude-haiku-5-5', 100_000, 0) - 0.01) < 1e-12)
  })
})

describe('Web search follows the AI picked', () => {
  beforeEach(() => { process.env.ANTHROPIC_API_KEY = 'test-key' })

  it('searches with Claude when Claude is picked, never Groq', async () => {
    let url = ''
    provider((u) => { url = String(u); return json({ type: 'error', error: { type: 'invalid_request_error', message: 'Web search is not enabled for this organization.' } }, 400) })
    await assert.rejects(searchWeb('Q', undefined, () => {}, 'anthropic'), { status: 503, message: /Claude Console → Settings → Capabilities/ })
    assert.match(url, /anthropic\.com/)
    assert.equal((await budgetStatus()).dayInr, 0) // turned away: nothing counted
  })

  it('tries a Groq search once more when the model skips the search', async () => {
    let n = 0
    const stream = (lines) => new Response(lines.map((l) => `data: ${JSON.stringify(l)}\n\n`).join(''), { headers: { 'content-type': 'text/event-stream' } })
    provider(() => (++n === 1
      ? stream([{ error: { message: 'Tool choice is required, but model did not call a tool' } }])
      : stream([{ choices: [{ delta: { content: 'Fact https://example.com/f' } }] }])))
    const events = []
    assert.match(await searchWeb('Q', undefined, (e) => events.push(e.text)), /Fact/)
    assert.equal(n, 2)
    assert.ok(events.some((t) => /Trying once more/.test(t)))
  })
})
