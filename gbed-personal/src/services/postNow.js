// "Post now" on a scheduled post of the planner. On the personal site it goes
// through Auto-post (api/social/), to every platform that is connected.
import { checkPost, createPost, getAccounts } from './social'

// Saved with the live post, so the server can refuse to post the same planned
// post twice and the calendar can show it once
export const plannedKey = (post) => `personal:${post.id}`

/** Platforms that can be posted to: { testRun, targets: { linkedin: { ready, account } } } */
export async function loadTargets() {
  const { platforms, dryRunEverywhere } = await getAccounts()
  return { testRun: dryRunEverywhere, targets: Object.fromEntries(platforms.map((p) => [p.id, { ready: p.ready, account: '' }])) }
}

/** → { testRun, live: [{ id, url }], failed: [{ id, error }] }. Throws when nothing went out. */
export async function postNow(post, { text, channels }) {
  const input = { title: post.title, text, channels, theme: post.theme, company: post.company, planned: plannedKey(post), dryRun: false }
  const checks = await checkPost(input)
  const problems = channels.flatMap((c) => checks[c]?.problems || [])
  if (problems.length) throw new Error(problems.join(' '))
  const made = await createPost(input, 'now')
  if (made.status === 'tested') return { testRun: true, live: [], failed: [] }
  const results = channels.map((id) => ({ id, ...made.results[id] }))
  const live = results.filter((r) => r.status === 'published').map(({ id, url }) => ({ id, url: url || '' }))
  const failed = results.filter((r) => r.status !== 'published').map(({ id, error }) => ({ id, error: error || 'It was not posted.' }))
  if (!live.length) throw Object.assign(new Error(failed.map((f) => f.error).join(' ')), { sent: true })
  return { testRun: false, live, failed }
}
