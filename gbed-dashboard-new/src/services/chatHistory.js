// AI Poster's past chats for each person, newest first:
//   { id, title, company, at, chat, options: { theme, tone, selected } }
// The server keeps them for KEEP_DAYS (api/poster/chats.js, in Supabase); this
// browser keeps a copy so the page opens at once and works while offline.
import { daysBetween, toISODate, todayISO } from '../utils/date.js'

export const MAX_CHATS = 50
export const KEEP_DAYS = 30
const recent = (e, now = Date.now()) => Date.parse(e.at) >= now - KEEP_DAYS * 86_400_000
export const historyKey = (email) => `gbed-poster-chats:${email}`

export function readChats(email, store = localStorage) {
  try {
    const list = JSON.parse(store.getItem(historyKey(email)))
    return Array.isArray(list) ? list.filter((e) => e?.id && Array.isArray(e.chat?.turns) && recent(e)) : []
  } catch {
    return []
  }
}

// When the browser's storage is full, the oldest chats make room
function write(email, list, store) {
  for (let kept = list; ; kept = kept.slice(0, -1)) {
    try {
      store.setItem(historyKey(email), JSON.stringify(kept))
      return kept
    } catch {
      if (!kept.length) return kept
    }
  }
}

/** Adds a chat or updates it; it moves to the top only when something was said or written in it. */
export function keepChat(email, chat, options, store = localStorage) {
  const list = readChats(email, store) // read again: another tab may have added one
  const old = list.find((e) => e.id === chat.id)
  const same = old && JSON.stringify(old.chat.turns) === JSON.stringify(chat.turns)
  const entry = {
    id: chat.id, company: chat.company, chat, options,
    title: chat.title || chat.turns.find((t) => t.ask)?.ask || chat.turns[0]?.text.trim().split('\n')[0].slice(0, 120) || 'New post',
    at: same ? old.at : new Date().toISOString(),
  }
  const next = [entry, ...list.filter((e) => e.id !== chat.id)].sort((a, b) => b.at.localeCompare(a.at)).slice(0, MAX_CHATS)
  return write(email, next, store)
}

export const dropChat = (email, id, store = localStorage) => write(email, readChats(email, store).filter((e) => e.id !== id), store)

/**
 * This browser's chats together with the server's: the newer copy of each wins.
 * Returns { list, upload }: upload = chats the server lacks or has an older copy of.
 */
export function mergeChats(email, server, store = localStorage) {
  const local = readChats(email, store)
  const byId = new Map(server.filter((e) => e?.id && Array.isArray(e.chat?.turns) && recent(e)).map((e) => [e.id, e]))
  const upload = []
  for (const e of local) {
    const theirs = byId.get(e.id)
    if (!theirs || e.at > theirs.at) {
      byId.set(e.id, e)
      upload.push(e)
    }
  }
  const list = write(email, [...byId.values()].sort((a, b) => b.at.localeCompare(a.at)).slice(0, MAX_CHATS), store)
  return { list, upload: upload.filter((e) => list.includes(e)) }
}

/** [{ label: "Today", chats }], without empty groups. */
export function groupChats(list, today = todayISO()) {
  const groups = [['Today', 0], ['Yesterday', 1], ['Previous 7 days', 7], ['Previous 30 days', 30], ['Older', Infinity]].map(([label, days]) => ({ label, days, chats: [] }))
  for (const e of list) groups.find((g) => daysBetween(toISODate(new Date(e.at)), today) <= g.days).chats.push(e)
  return groups.filter((g) => g.chats.length)
}
