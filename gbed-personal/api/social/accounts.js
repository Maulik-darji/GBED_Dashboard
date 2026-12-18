// GET /api/social/accounts              which platforms are connected (setting names only, never values)
// GET /api/social/accounts?check=<id>   also asks that platform whose account the token belongs to
//
// Signed-in people only. The check is the safest way to prove a token works:
// it reads the account name and posts nothing.
import { aiProvider, aiReady } from '../_lib/ai.js'
import { HttpError, allowMethods, clientIp, route, send } from '../_lib/http.js'
import { CHANNELS, preparePublishers, publisherStatus, publishers } from '../_lib/publishers/index.js'
import { dryRunEverywhere } from '../_lib/queue.js'
import { limit } from '../_lib/rateLimit.js'
import { requirePage } from '../_lib/session.js'

export default route(async (req, res) => {
  allowMethods(req, 'GET')
  await requirePage(req, 'publisher')
  await limit('social-accounts', clientIp(req), 60, 60)
  await preparePublishers()

  const check = new URL(req.url, 'http://x').searchParams.get('check')
  if (check) {
    if (!CHANNELS.includes(check)) throw new HttpError(400, 'Unknown platform.')
    const p = publishers[check]
    if (!p.ready()) return send(res, 200, { id: check, ok: false, error: `Not connected: ${publisherStatus(p).hint || `add ${publisherStatus(p).missing.join(', ')} to .env.local and restart`}.` })
    try {
      const account = await p.whoami()
      return send(res, 200, { id: check, ok: true, account })
    } catch (err) {
      if (err?.name !== 'PublishError') req.log.error('social.check_crashed', { channel: check, err })
      return send(res, 200, { id: check, ok: false, error: err?.name === 'PublishError' ? err.message : 'Unexpected error. See the server log.' })
    }
  }

  send(res, 200, {
    platforms: CHANNELS.map((c) => publisherStatus(publishers[c])),
    dryRunEverywhere: dryRunEverywhere(),
    ai: aiReady(),
    aiProvider: aiProvider(),
    scheduler: { seconds: Math.max(Number(process.env.SCHEDULER_SECONDS) || 30, 10), enabled: process.env.SCHEDULER_ENABLED !== 'false' },
  })
})
