import './setup.js'
import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import draft from '../api/ai/draft.js'
import plan from '../api/ai/plan.js'
import { findUser } from '../api/_lib/config.js'
import { signToken } from '../api/_lib/session.js'
import { browserPost, call } from './helpers.js'
import { TEST_USERS } from './setup.js'

const signedIn = () => ({ cookie: `gbed_session=${signToken(findUser(TEST_USERS.admin.email))}` })
const realFetch = globalThis.fetch
// Stands in for Groq: no test ever talks to a real AI service
const groqReplies = (data) => {
  process.env.GROQ_API_KEY = 'test-key'
  globalThis.fetch = async () => new Response(JSON.stringify({ model: 'test-model', choices: [{ message: { content: JSON.stringify(data) } }] }))
}

afterEach(() => {
  globalThis.fetch = realFetch
  delete process.env.GROQ_API_KEY
})

describe('AI routes', () => {
  const body = { topic: 'Bridge deck complete', channels: ['x'] }

  it('need sign-in', async () => {
    assert.equal((await call(draft, browserPost(body))).status, 401)
    assert.equal((await call(plan, browserPost({ slots: [{}] }))).status, 401)
  })

  it('say when AI is not set up', async () => {
    assert.equal((await call(draft, browserPost(body, signedIn()))).status, 503)
  })

  it('draft returns the AI text, cut to the platform limit', async () => {
    groqReplies({ x: { text: 'a'.repeat(400), title: 'Deck' } })
    const res = await call(draft, browserPost(body, signedIn()))
    assert.equal(res.status, 200)
    assert.equal(res.json.drafts.x.text.length, 280)
    assert.equal(res.json.model, 'test-model')
  })

  it('changes the post so far without searching again', async () => {
    const sent = []
    process.env.GROQ_API_KEY = 'test-key'
    globalThis.fetch = async (_url, options) => {
      sent.push(options.body)
      return new Response(JSON.stringify({ model: 'test-model', choices: [{ message: { content: JSON.stringify({ x: { text: 'Short', title: 'T' } }) } }] }))
    }
    const res = await call(draft, browserPost({ ...body, topic: 'Make it shorter', previous: 'The long first post', facts: 'Known fact', research: true }, signedIn()))
    assert.equal(res.json.drafts.x.text, 'Short')
    assert.equal(sent.length, 1)
    assert.match(sent[0], /The long first post/)
    assert.match(sent[0], /Known fact/)
  })

  it('suggests a picture or video for the platforms picked', async () => {
    let sent = ''
    process.env.GROQ_API_KEY = 'test-key'
    const media = { type: 'video', idea: 'A drone shot of the deck, vertical.' }
    globalThis.fetch = async (_url, options) => {
      sent = options.body
      return new Response(JSON.stringify({ model: 'test-model', choices: [{ message: { content: JSON.stringify({ reply: '', media, x: { text: 'Post', title: 'T' } }) } }] }))
    }
    const res = await call(draft, browserPost({ ...body, postTo: ['x', 'instagram', 'nope'] }, signedIn()))
    assert.deepEqual(res.json.media, media)
    assert.match(sent, /posted on: x, instagram\./)
  })

  it('answers a question without a post', async () => {
    groqReplies({ reply: 'I write posts.', x: { text: '', title: '' } })
    const res = await call(draft, browserPost({ ...body, topic: 'What can you do?', previous: 'A post' }, signedIn()))
    assert.equal(res.json.reply, 'I write posts.')
    assert.equal(res.json.drafts.x.text, '')
  })

  it('streams what the search does, then the result', async () => {
    process.env.GROQ_API_KEY = 'test-key'
    const events = [
      { choices: [{ delta: { reasoning: 'Look it up.' } }] },
      { choices: [{ delta: { executed_tools: [{ name: 'browser.search', arguments: '{"query":"ai news"}', output: 'results' }] } }] },
      { choices: [{ delta: { content: 'A fact. https://example.com/a' } }] },
    ]
    globalThis.fetch = async (_url, options) => JSON.parse(options.body).stream
      ? new Response(events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join(''))
      : new Response(JSON.stringify({ model: 'test-model', choices: [{ message: { content: JSON.stringify({ x: { text: 'Post', title: 'T' } }) } }] }))
    const res = await call(draft, browserPost({ ...body, research: true, stream: true }, signedIn()))
    const lines = res.body.trim().split('\n').map((l) => JSON.parse(l))
    assert.deepEqual(lines.filter((l) => l.type === 'log').map((l) => l.kind), ['step', 'thought', 'thought', 'search', 'step'])
    assert.equal(lines.at(-1).type, 'result')
    assert.equal(lines.at(-1).drafts.x.text, 'Post')
    assert.match(lines.at(-1).facts, /A fact/)
  })

  it('plan returns one title per slot', async () => {
    groqReplies({ titles: ['First idea'] })
    const res = await call(plan, browserPost({ slots: [{ date: '2027-01-05' }, { date: '2027-01-06' }] }, signedIn()))
    assert.deepEqual(res.json.titles, ['First idea', ''])
  })
})
