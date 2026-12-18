import { useCallback, useEffect, useState } from 'react'
import { api } from '../services/api'
import { useAuthStore } from '../store/authStore'

const nothing = { posts: [], hiddenDrafts: 0, removedPlanned: [], loading: true, error: '' }
// The last answer and whose it is. Coming back from a post shows it at once, so
// the rows don't move while a fresh copy loads.
let last = { email: null, data: nothing }

// Posts from the server for the Content calendar (api/posts/list.js), all
// statuses at once. Loaded again when `tab` changes, quietly: the posts already
// there stay on screen, so switching tabs never shows "Loading".
export default function useServerPosts(tab) {
  const email = useAuthStore((s) => s.user?.email)
  const [server, setServer] = useState(() => (last.email === email ? last.data : nothing))
  useEffect(() => {
    let open = true
    api('/posts/list')
      .then((d) => {
        if (!open) return
        last = { email, data: { posts: d.posts, hiddenDrafts: d.hiddenDrafts || 0, removedPlanned: d.removedPlanned || [], loading: false, error: '' } }
        setServer(last.data)
      })
      .catch((err) => open && setServer((s) => ({ ...s, loading: false, error: err.message })))
    return () => { open = false }
  }, [tab, email])
  // After a post was taken off the calendar: gone from the screen at once.
  // `channel`: only that platform's copy is gone; the post stays while others are live.
  const removed = useCallback((id, channel) => setServer((s) => {
    const post = s.posts.find((p) => p.id === id)
    const left = channel ? post?.channels.filter((c) => c.id !== channel) : []
    if (left?.length) {
      const data = { ...s, posts: s.posts.map((p) => (p.id === id ? { ...p, channels: left, canDelete: false } : p)) }
      last = { email, data }
      return data
    }
    const data = { ...s, posts: s.posts.filter((p) => p.id !== id), removedPlanned: post?.planned ? [...s.removedPlanned, post.planned] : s.removedPlanned }
    last = { email, data }
    return data
  }), [email])
  return { ...server, removed }
}
