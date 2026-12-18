// AI Poster's past chats, kept in this browser for each person (like the open
// chat itself, see hooks/usePageState.js), newest first:
//   { id, title, company, at, chat, options: { theme, tone, selected } }
import { daysBetween, toISODate, todayISO } from '../utils/date.js'

export const MAX_CHATS = 50
export const historyKey = (email) => `gbed-poster-chats:${email}`

export function readChats(email, store = localStorage) {
  try {
    const list = JSON.parse(store.getItem(historyKey(email)))
    return Array.isArray(list) ? list.filter((e) => e?.id && Array.isArray(e.chat?.turns)) : []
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

/** [{ label: "Today", chats }], without empty groups. */
export function groupChats(list, today = todayISO()) {
  const groups = [['Today', 0], ['Yesterday', 1], ['Previous 7 days', 7], ['Previous 30 days', 30], ['Older', Infinity]].map(([label, days]) => ({ label, days, chats: [] }))
  for (const e of list) groups.find((g) => daysBetween(toISODate(new Date(e.at)), today) <= g.days).chats.push(e)
  return groups.filter((g) => g.chats.length)
}
