// Sends AI Poster chats to the server, which keeps them in Supabase for 30 days
// (api/poster/chats.js). A failure never stops the page: the chat stays in this
// browser and goes up with the next save or the next visit.
import { api } from './api'

export const loadServerChats = () => api('/poster/chats').then((r) => r.chats || [])

const sent = new Map() // id → what was last sent, so an unchanged chat isn't sent again
export function uploadChat(entry) {
  const body = JSON.stringify(entry)
  if (sent.get(entry.id) === body) return Promise.resolve()
  sent.set(entry.id, body)
  return api('/poster/chats', { method: 'POST', body: { action: 'save', chat: entry } }).catch(() => sent.delete(entry.id))
}

export function removeServerChat(id) {
  sent.delete(id)
  return api('/poster/chats', { method: 'POST', body: { action: 'delete', id } }).catch(() => {})
}
