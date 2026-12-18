// The posting queue (see _lib/queue.js).
//
// GET  /api/social/posts
//      → { posts }  (other people's drafts are left out, for admins too)
// POST /api/social/posts
//      { action: "create", mode: "draft" | "submit" | "schedule" | "now", post }
//      { action: "update", id, post }
//      { action: "check", post }                → problems per platform, nothing saved
//      { action: "submit" | "approve" | "reject" | "cancel" | "delete", id, comment?, seen? }
//      { action: "publish", id, real?, sure? }   post now / retry the platforms that failed
//      → { post } (or { readiness } for check)
//
// Approving, scheduling and posting are for admins; anyone signed in can write
// drafts and send them for approval.
import { HttpError, allowMethods, assertSameOrigin, clientIp, readJson, route, send } from '../_lib/http.js'
import { canSee, cleanPostInput, createPost, decide, listPosts, publishPost, readiness, updatePost } from '../_lib/queue.js'
import { preparePublishers } from '../_lib/publishers/index.js'
import { readRemoved } from '../_lib/removedPosts.js'
import { limit } from '../_lib/rateLimit.js'
import { requirePage } from '../_lib/session.js'

const ID = /^post-[a-z0-9]+-[\w-]{4,12}$/

export default route(async (req, res) => {
  allowMethods(req, 'GET', 'POST')
  const user = await requirePage(req, 'publisher')
  await preparePublishers()
  if (req.method === 'GET') {
    const removed = new Set((await readRemoved()).map((r) => r.id)) // taken off the Content calendar
    return send(res, 200, { posts: (await listPosts(user)).filter((p) => !(p.status === 'published' && (removed.has(p.id) || p.channels.every((c) => removed.has(`${p.id}#${c}`))))) })
  }

  assertSameOrigin(req)
  await limit('social-posts', clientIp(req), 120, 60)
  const body = await readJson(req, 128 * 1024)
  const action = String(body.action || '')
  const id = typeof body.id === 'string' && ID.test(body.id) ? body.id : null
  const needId = () => { if (!id) throw new HttpError(400, 'Which post?') }

  switch (action) {
    case 'check':
      return send(res, 200, { readiness: readiness(cleanPostInput(body.post)) })
    case 'create':
      if (!['draft', 'submit', 'schedule', 'now'].includes(body.mode)) throw new HttpError(400, 'Unknown mode.')
      return send(res, 200, { post: await createPost(body.post, body.mode, user) })
    case 'update':
      needId()
      return send(res, 200, { post: await updatePost(id, body.post, user, body.seen) })
    case 'publish':
      needId()
      return send(res, 200, { post: await publishPost(id, user, { real: body.real === true, sure: body.sure === true }) })
    case 'submit':
    case 'approve':
    case 'reject':
    case 'cancel':
    case 'delete': {
      needId()
      const post = await decide(id, action, user, typeof body.comment === 'string' ? body.comment : '', body.seen)
      // Sent back or cancelled by an admin: it is the writer's private draft again
      return send(res, 200, { post: canSee(post, user) ? post : { id, deleted: true } })
    }
    default:
      throw new HttpError(400, 'Unknown action.')
  }
})
