import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { chatContext, chatFacts } from '../src/services/chatContext.js'

describe('what the AI knows about the chat', () => {
  const turns = [
    { ask: 'Post on the record', draft: true, channels: ['instagram'], versions: { instagram: 'We set a record' }, facts: 'Fact A\nFact B' },
    { ask: 'Find new projects for LinkedIn', draft: false, reply: 'You can share updates.' },
    { ask: 'Shorter', draft: true, channels: ['x'], versions: { x: 'On screen' }, facts: 'Fact C\nFact A' },
  ]

  it('has the messages, answers and earlier posts in order; the one on screen only by name', () => {
    assert.equal(chatContext(turns), [
      'Person: Post on the record', 'You: (wrote an earlier post for instagram) We set a record',
      'Person: Find new projects for LinkedIn', 'You: You can share updates.',
      'Person: Shorter', 'You: (wrote the post so far)',
    ].join('\n'))
  })

  it('keeps a long chat within its limit, and what the person asked for longest', () => {
    const long = Array.from({ length: 60 }, (_, i) => ({ ask: `Wish ${i}`, draft: false, reply: 'r'.repeat(900) }))
    const text = chatContext(long)
    assert.ok(text.length <= 6000)
    assert.match(text, /Wish 0\n/)
    assert.match(text, /Wish 59\nYou: r/)
  })

  it('has every fact once, the newest search first', () => assert.equal(chatFacts(turns), 'Fact C\nFact A\nFact B'))
})
