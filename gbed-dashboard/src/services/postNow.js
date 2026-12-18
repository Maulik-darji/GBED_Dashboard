// "Post now" on a scheduled post of the planner. On the main dashboard it goes
// through AI Poster's publishing (api/poster/), which posts to LinkedIn.
import { loadPosts, postAction } from './posterPosts'

// Saved with the live post, so the server can refuse to post the same planned
// post twice and the calendar can show it once
export const plannedKey = (post) => `main:${post.id}`

/** Platforms that can be posted to: { testRun, targets: { linkedin: { ready, account } } } */
export async function loadTargets() {
  const { linkedin } = await loadPosts()
  return { testRun: linkedin.testRun, targets: { linkedin: { ready: linkedin.ready || linkedin.testRun, account: linkedin.account } } }
}

/** → { testRun, live: [{ id, url }], failed: [] }. Throws when nothing went out. */
export async function postNow(post, { text }) {
  const { post: saved } = await postAction('save', {
    title: post.title, text, theme: post.theme, company: post.company, channels: ['linkedin'], planned: plannedKey(post),
  })
  try {
    const { post: done } = await postAction('publish', { id: saved.id, updatedAt: saved.updatedAt })
    if (done.testRun) await postAction('delete', { id: saved.id }).catch(() => {}) // nothing was sent: leave no stray draft
    return { testRun: done.testRun, live: [{ id: 'linkedin', url: done.url || '' }], failed: [] }
  } catch (err) {
    // Refused: leave no stray draft. Without a clear answer it may have gone out, so it is kept.
    if (err.status && ![500, 504].includes(err.status)) await postAction('delete', { id: saved.id }).catch(() => {})
    throw err
  }
}
