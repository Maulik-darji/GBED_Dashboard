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
      const answer = sent.length === 1 ? { action: 'change', subject: 'Make the post shorter', search: 'no', sameSubject: true } : { x: { text: 'Short', title: 'T' } }
      return new Response(JSON.stringify({ model: 'test-model', choices: [{ message: { content: JSON.stringify(answer) } }] }))
    }
    const res = await call(draft, browserPost({ ...body, topic: 'Make it shorter', versions: { x: 'The long first post', nope: 'Not a platform' }, facts: 'Known fact', research: true }, signedIn()))
    assert.equal(res.json.drafts.x.text, 'Short')
    assert.equal(sent.length, 2) // what does it ask, then the change; no search
    assert.equal(res.json.fresh, false)
    assert.match(sent[1], /The long first post/)
    assert.match(sent[1], /Known fact/)
    assert.doesNotMatch(sent[1], /Not a platform/)
  })

  // Groq: first what the message asks for, then the search (a stream), then the post
  const groqChat = (plan, searches, post) => {
    const sent = []
    process.env.GROQ_API_KEY = 'test-key'
    globalThis.fetch = async (_url, options) => {
      const request = JSON.parse(options.body)
      const text = request.messages.at(-1).content
      const kind = request.stream ? 'search' : /The newest message/.test(text) ? 'plan' : 'write'
      sent.push({ kind, text })
      if (kind === 'search') return new Response(searches.shift().map((e) => `data: ${JSON.stringify(e)}\n\n`).join(''))
      return new Response(JSON.stringify({ model: 'test-model', choices: [{ message: { content: JSON.stringify(kind === 'plan' ? plan : post) } }] }))
    }
    return sent
  }
  const followUp = { ...body, topic: 'just search and provide me post', versions: { x: 'The old record post' }, history: 'Person: Find new projects in the infra field', facts: 'Old record fact', research: false }
  const wantsNew = { action: 'new', subject: 'New infrastructure projects in India', search: 'asked', sameSubject: false }
  const tooLong = [{ error: { message: 'Please reduce the length of the messages or completion.' } }]

  it('searches and writes a new post when a later message asks for one', async () => {
    const sent = groqChat(wantsNew, [[{ choices: [{ delta: { content: 'A new metro line. https://example.com/m' } }] }]], { reply: '', x: { text: 'Metro', title: 'T' } })
    const res = await call(draft, browserPost(followUp, signedIn()))
    assert.deepEqual(sent.map((r) => r.kind), ['plan', 'search', 'write'])
    assert.match(sent[0].text, /Find new projects in the infra field/)
    assert.match(sent[1].text, /New infrastructure projects in India/)
    assert.match(sent[2].text, /A new metro line/)
    assert.doesNotMatch(sent[2].text, /Old record fact/)
    assert.equal(res.json.fresh, true)
    assert.equal(res.json.searched, true)
  })

  it('writes another version from the facts it has, without reading or searching again', async () => {
    const sent = groqChat(wantsNew, [], { reply: '', x: { text: 'Second version', title: 'T' } })
    const res = await call(draft, browserPost({ ...followUp, research: true, facts: 'Metro fact', again: { action: 'new', subject: 'The new metro line', text: 'First version' } }, signedIn()))
    assert.deepEqual(sent.map((r) => r.kind), ['write'])
    for (const text of [/Metro fact/, /The new metro line/, /First version/]) assert.match(sent[0].text, text)
    assert.equal(res.json.drafts.x.text, 'Second version')
    assert.deepEqual(res.json.plan, { action: 'new', subject: 'The new metro line' })
    assert.equal(res.json.searched, false)
  })

  it('searches once more without opening pages when too much was read', async () => {
    const sent = groqChat(wantsNew, [tooLong, [{ choices: [{ delta: { content: 'A fact. https://example.com/a' } }] }]], { reply: '', x: { text: 'Post', title: 'T' } })
    const res = await call(draft, browserPost(followUp, signedIn()))
    assert.deepEqual(sent.map((r) => r.kind), ['plan', 'search', 'search', 'write'])
    assert.match(sent[2].text, /do not open any page/)
    assert.equal(res.json.drafts.x.text, 'Post')
  })

  it('writes nothing when what they asked to find was not found', async () => {
    const sent = groqChat(wantsNew, [tooLong, tooLong], { reply: '', x: { text: 'Made up', title: 'T' } })
    const res = await call(draft, browserPost(followUp, signedIn()))
    assert.deepEqual(sent.map((r) => r.kind), ['plan', 'search', 'search'])
    assert.equal(res.json.drafts.x.text, '')
    assert.match(res.json.reply, /did not write a post/)
  })

  it('writes each platform its own post and picture idea', async () => {
    const media = { type: 'video', idea: 'A drone shot of the deck, vertical.' }
    groqReplies({ reply: '', x: { text: 'Short', title: 'T', media: { type: 'poster', idea: 'Unknown kind' } }, instagram: { text: 'Warm', title: 'T', media } })
    const { drafts } = (await call(draft, browserPost({ ...body, channels: ['x', 'instagram', 'nope'] }, signedIn()))).json
    assert.deepEqual(drafts, { x: { text: 'Short', title: 'T', media: null }, instagram: { text: 'Warm', title: 'T', media } })
  })

  it('answers a question without a post', async () => {
    groqReplies({ reply: 'I write posts.', x: { text: '', title: '' } })
    const res = await call(draft, browserPost({ ...body, topic: 'What can you do?', versions: { x: 'A post' } }, signedIn()))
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
