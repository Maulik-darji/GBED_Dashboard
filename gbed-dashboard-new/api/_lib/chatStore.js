// AI Poster chat history, kept for each person for KEEP_DAYS after a chat was
// last used. Supabase table poster_chats once connected (see supabase/schema.sql),
// otherwise .data/poster-chats.json (development only). Chats older than that
// are deleted whenever chats are loaded or saved.
import path from 'node:path'
import { HttpError } from './http.js'
import { changeSetting, readSetting } from './settings.js'
import { db, dbReady } from './supabase.js'

export const KEEP_DAYS = 30
const TABLE = 'poster_chats'
const NO_STORE = 'Chat history needs the database, which is not connected yet.'
const file = () => process.env.CHATS_FILE || path.resolve('.data', 'poster-chats.json')
const cutoff = (now = Date.now()) => new Date(now - KEEP_DAYS * 86_400_000).toISOString()
const fresh = (e) => e.updatedAt >= cutoff()

// The table is missing or the database refused: say what to do, never the details
async function inDb(work, log) {
  try {
    return await work()
  } catch (err) {
    log?.error('chats.db_failed', { reason: err?.message })
    throw new HttpError(503, err?.message === 'database 404'
      ? 'Chat history is not set up in the database yet: run supabase/schema.sql in Supabase.'
      : 'Chat history could not be reached. Your chats are still in this browser.')
  }
}

const fromRow = (r) => ({ id: r.id, title: r.title, company: r.company, chat: r.chat, options: r.options, at: r.at, updatedAt: r.updated_at })

/** This person's chats from the last KEEP_DAYS days, newest first. */
export async function listChats(email, log) {
  if (dbReady()) {
    return inDb(async () => {
      await db(TABLE, { method: 'DELETE', query: { updated_at: `lt.${cutoff()}` } })
      const rows = await db(TABLE, { query: { select: 'id,title,company,chat,options,at,updated_at', owner_email: `eq.${email}`, order: 'at.desc' } })
      return rows.map(fromRow)
    }, log)
  }
  if (process.env.VERCEL) throw new HttpError(503, NO_STORE)
  const all = (await readSetting('poster_chats', file())) || {}
  return (all[email] || []).filter(fresh).sort((a, b) => b.at.localeCompare(a.at))
}

/** Add a chat or replace it. */
export async function saveChat(email, entry, log) {
  const updatedAt = new Date().toISOString()
  if (dbReady()) {
    return inDb(async () => {
      const row = { owner_email: email, id: entry.id, title: entry.title, company: entry.company, chat: entry.chat, options: entry.options, at: entry.at, updated_at: updatedAt }
      await db(TABLE, { method: 'POST', query: { on_conflict: 'owner_email,id' }, body: row, upsert: true })
      return { ...entry, updatedAt }
    }, log)
  }
  await changeSetting('poster_chats', file(), (all = {}) => {
    const mine = (all[email] || []).filter((e) => e.id !== entry.id && fresh(e))
    return { ...all, [email]: [{ ...entry, updatedAt }, ...mine] }
  }, NO_STORE)
  return { ...entry, updatedAt }
}

/** Delete one of this person's chats. */
export async function deleteChat(email, id, log) {
  if (dbReady()) return inDb(() => db(TABLE, { method: 'DELETE', query: { owner_email: `eq.${email}`, id: `eq.${id}` } }), log)
  await changeSetting('poster_chats', file(), (all = {}) => ({ ...all, [email]: (all[email] || []).filter((e) => e.id !== id) }), NO_STORE)
  return null
}
