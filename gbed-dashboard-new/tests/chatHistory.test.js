import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { MAX_CHATS, dropChat, groupChats, keepChat, mergeChats, readChats } from '../src/services/chatHistory.js'

const memory = (limit = Infinity) => {
  const m = new Map()
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { if (v.length > limit) throw new Error('full'); m.set(k, v) } }
}
const chat = (id, ask = 'Hello') => ({ id, company: 'pil', title: '', turns: [{ id: 't', ask, text: '' }] })

describe('AI Poster chat history', () => {
  it('keeps chats per person and can remove one', () => {
    const store = memory()
    keepChat('a@x', chat('1'), {}, store)
    keepChat('a@x', chat('2', 'Second'), {}, store)
    assert.deepEqual(readChats('b@x', store), [])
    assert.deepEqual(readChats('a@x', store).map((e) => e.title).sort(), ['Hello', 'Second'])
    assert.deepEqual(dropChat('a@x', '1', store).map((e) => e.id), ['2'])
  })

  it('updates a chat in place, and keeps its date when nothing was said', () => {
    const store = memory()
    const [first] = keepChat('a@x', chat('1'), {}, store)
    const [again, ...rest] = keepChat('a@x', { ...chat('1'), postId: 'p' }, { tone: 'Friendly' }, store)
    assert.equal(rest.length, 0)
    assert.equal(again.at, first.at)
    assert.equal(again.chat.postId, 'p')
  })

  it('has a limit, and drops the oldest when storage is full', () => {
    const store = memory()
    for (let i = 0; i < MAX_CHATS + 5; i++) keepChat('a@x', chat(String(i)), {}, store)
    assert.equal(readChats('a@x', store).length, MAX_CHATS)
    const small = memory(400)
    for (let i = 0; i < 6; i++) keepChat('a@x', chat(String(i)), {}, small)
    const left = readChats('a@x', small)
    assert.ok(left.length >= 1 && left.length < 6)
  })

  it('groups by day', () => {
    const at = (d) => ({ id: d, at: new Date(`${d}T12:00:00`).toISOString() })
    const groups = groupChats([at('2026-12-18'), at('2026-12-17'), at('2026-12-13'), at('2026-01-01')], '2026-12-18')
    assert.deepEqual(groups.map((g) => g.label), ['Today', 'Yesterday', 'Previous 7 days', 'Older'])
  })

  it('forgets chats older than 30 days', () => {
    const store = memory()
    const old = { id: 'o', company: 'pil', title: 'Old', at: new Date(Date.now() - 31 * 86_400_000).toISOString(), chat: chat('o') }
    store.setItem('gbed-poster-chats:a@x', JSON.stringify([old]))
    assert.deepEqual(readChats('a@x', store), [])
  })

  it('merges the server’s chats with this browser’s, newer copy first', () => {
    const store = memory()
    const [mine] = keepChat('a@x', chat('both', 'Local and newer'), {}, store)
    keepChat('a@x', chat('local', 'Only here'), {}, store)
    const older = { ...mine, title: 'Server and older', at: new Date(Date.now() - 86_400_000).toISOString() }
    const elsewhere = { id: 'server', company: 'pil', title: 'From another computer', at: new Date(Date.now() - 3600_000).toISOString(), chat: chat('server') }
    const { list, upload } = mergeChats('a@x', [older, elsewhere], store)
    assert.deepEqual(list.map((e) => e.id).sort(), ['both', 'local', 'server'])
    assert.equal(list.find((e) => e.id === 'both').title, 'Local and newer')
    assert.deepEqual(upload.map((e) => e.id).sort(), ['both', 'local'])
    assert.ok(readChats('a@x', store).some((e) => e.id === 'server'))
  })
})
