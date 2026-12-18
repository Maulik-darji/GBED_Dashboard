// GET  /api/posts/list → { posts, hiddenDrafts, removedPlanned }
// POST /api/posts/list { action: 'remove', id, live? } → takes a published post off the calendar
//      (it was deleted on the platform): its author or an admin. live: true (admins)
//      deletes it on LinkedIn too.
// removedPlanned: the planner posts that removed ones were sent from ("Post now").
// Published and scheduled posts by anyone, and the drafts this person may see.
// hiddenDrafts: for admins, how many drafts other people have (the number only).
// (api/_lib/postList.js). For people who can open the Content calendar (page key 'posts').
import { HttpError, allowMethods, assertSameOrigin, clientIp, readJson, route, send } from '../_lib/http.js'
import { listAllPosts, removePost } from '../_lib/postList.js'
import { limit } from '../_lib/rateLimit.js'
import { requirePage } from '../_lib/session.js'

export default route(async (req, res) => {
  allowMethods(req, 'GET', 'POST')
  if (req.method === 'POST') assertSameOrigin(req)
  const user = await requirePage(req, 'posts')
  if (req.method === 'POST') {
    await limit('posts-remove', clientIp(req), 60, 60)
    const body = await readJson(req, 4 * 1024)
    if (body.action !== 'remove' || typeof body.id !== 'string') throw new HttpError(400, 'Unknown action.')
    const live = body.live === true
    await removePost(body.id, user, { live })
    req.log.info('posts.removed', { id: body.id, live })
    return send(res, 200, { ok: true })
  }
  return send(res, 200, await listAllPosts(user))
})
