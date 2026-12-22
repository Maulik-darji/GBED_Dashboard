// /api/poster/chats — your own AI Poster chat history; needs access to AI Poster.
//   GET                          → { chats, keepDays }   chats used in the last 30 days
//   POST { action: 'save', chat }  keep a chat (new, or a newer version of one)
//   POST { action: 'delete', id }  remove one
// The owner always comes from the signed session: nobody can read or change
// another person's chats.
import { deleteChat, KEEP_DAYS, listChats, saveChat } from '../_lib/chatStore.js'
import { HttpError, allowMethods, assertSameOrigin, readJson, route, send } from '../_lib/http.js'
import { limit } from '../_lib/rateLimit.js'
import { requirePage } from '../_lib/session.js'

const MAX_BYTES = 400 * 1024 // one chat, with its facts and every version
const s = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '')
const goodId = (v) => typeof v === 'string' && /^[\w-]{1,64}$/.test(v)
const isDate = (v) => typeof v === 'string' && !Number.isNaN(Date.parse(v))

function entryFrom(body) {
  const e = body?.chat
  if (!e || !goodId(e.id) || !Array.isArray(e.chat?.turns) || !e.chat.turns.length) throw new HttpError(400, 'That chat could not be read.')
  const o = e.options && typeof e.options === 'object' ? e.options : {}
  return {
    id: e.id,
    title: s(e.title, 120) || 'New post',
    company: s(e.company, 40),
    chat: e.chat,
    options: { theme: s(o.theme, 40), tone: s(o.tone, 40), selected: Array.isArray(o.selected) ? o.selected.filter((c) => typeof c === 'string').slice(0, 10) : [] },
    at: isDate(e.at) ? new Date(e.at).toISOString() : new Date().toISOString(),
  }
}

export default route(async (req, res) => {
  allowMethods(req, 'GET', 'POST')
  const user = await requirePage(req, 'poster')
  if (req.method === 'GET') {
    await limit('poster-chats-read', user.email, 120, 60 * 60)
    return send(res, 200, { chats: await listChats(user.email, req.log), keepDays: KEEP_DAYS })
  }

  assertSameOrigin(req)
  // A chat is saved a moment after each change, so this allows a busy hour of writing
  await limit('poster-chats', user.email, 1200, 60 * 60)
  const body = await readJson(req, MAX_BYTES)
  if (body.action === 'save') return send(res, 200, { chat: await saveChat(user.email, entryFrom(body), req.log) })
  if (body.action === 'delete') {
    if (!goodId(body.id)) throw new HttpError(400, 'Which chat?')
    await deleteChat(user.email, body.id, req.log)
    return send(res, 200, { ok: true })
  }
  throw new HttpError(400, 'Unknown action.')
})
