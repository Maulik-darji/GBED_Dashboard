// Run the scheduler now: publish every approved post whose time has come.
//
// POST /api/social/run-due   an admin, from the dashboard ("Run scheduler now")
// GET  /api/social/run-due   a cron job, with the header
//                            Authorization: Bearer <CRON_SECRET>
//                            (Vercel Cron sends this when CRON_SECRET is set)
// Locally you do not need either: `npm run dev` runs it every 30 seconds.
import { HttpError, allowMethods, assertSameOrigin, route, send } from '../_lib/http.js'
import { safeEqual } from '../_lib/crypto.js'
import { runDue } from '../_lib/queue.js'
import { requireUser } from '../_lib/session.js'

export default route(async (req, res) => {
  allowMethods(req, 'GET', 'POST')
  if (req.method === 'GET') {
    const secret = process.env.CRON_SECRET || ''
    const given = String(req.headers.authorization || '').replace(/^Bearer /, '')
    if (secret.length < 32 || !safeEqual(given, secret)) throw new HttpError(401, 'Not allowed.')
  } else {
    assertSameOrigin(req)
    await requireUser(req, 'admin')
  }
  const done = await runDue()
  send(res, 200, { ran: done.length, posts: done.map((p) => ({ id: p.id, status: p.status })) })
})
