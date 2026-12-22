// GET /api/ai/providers — which AIs can write, for the picker in AI Poster.
// Names only: never a key or a model. Admins also get Claude's estimated
// credit left (api/_lib/claudeSpend.js).
import { aiProvider, aiProviders } from '../_lib/ai.js'
import { claudeCredit } from '../_lib/claudeSpend.js'
import { allowMethods, clientIp, route, send } from '../_lib/http.js'
import { limit } from '../_lib/rateLimit.js'
import { requireUser } from '../_lib/session.js'

const NAME = { groq: 'Groq', anthropic: 'Claude' }
const ID = { groq: 'groq', anthropic: 'claude' }

export default route(async (req, res) => {
  allowMethods(req, 'GET')
  const user = await requireUser(req)
  await limit('ai-providers', clientIp(req), 60, 60)
  const ready = aiProviders()
  send(res, 200, {
    default: aiProvider() ? ID[aiProvider()] : null,
    providers: Object.keys(NAME).map((p) => ({ id: ID[p], name: NAME[p], ready: ready.includes(p) })),
    ...(user.role === 'admin' && ready.includes('anthropic') && { claudeCredit: await claudeCredit().catch(() => null) }),
  })
})
