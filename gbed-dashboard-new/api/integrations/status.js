// GET /api/integrations/status — admin only.
// Which integrations have their settings filled in. Replies with true/false
// and the NAMES of the env vars still missing, never any value.
import { aiMissing, aiProvider } from '../_lib/ai.js'
import { budgetStatus } from '../_lib/aiBudget.js'
import { config } from '../_lib/config.js'
import { entraReady } from '../_lib/entra.js'
import { allowMethods, clientIp, route, send } from '../_lib/http.js'
import { limit } from '../_lib/rateLimit.js'
import { requireUser } from '../_lib/session.js'

const check = (pairs) => {
  const missing = pairs.filter(([, v]) => !v).map(([k]) => k)
  return { ready: missing.length === 0, missing }
}

export default route(async (req, res) => {
  allowMethods(req, 'GET')
  await requireUser(req, 'admin')
  await limit('integrations', clientIp(req), 60, 60)

  const { supabase, entra, social, upstash } = config
  send(res, 200, {
    database: check([['SUPABASE_URL', supabase.url], ['SUPABASE_ANON_KEY', supabase.anonKey], ['SUPABASE_SERVICE_ROLE_KEY', supabase.serviceRoleKey]]),
    microsoft: {
      ...check([['ENTRA_ENABLED', entra.enabled], ['ENTRA_TENANT_ID', entra.tenantId], ['ENTRA_ALLOWED_DOMAINS', entra.allowedDomains.length], ['SUPABASE_URL', supabase.url], ['SUPABASE_ANON_KEY', supabase.anonKey]]),
      ready: entraReady() && Boolean(entra.tenantId),
    },
    linkedin: check([['LINKEDIN_CLIENT_ID', social.linkedin.clientId], ['LINKEDIN_CLIENT_SECRET', social.linkedin.clientSecret]]),
    meta: check([['META_APP_ID', social.meta.appId], ['META_APP_SECRET', social.meta.appSecret]]),
    youtube: check([['YOUTUBE_API_KEY', social.youtube.apiKey], ['GOOGLE_CLIENT_ID', social.youtube.clientId], ['GOOGLE_CLIENT_SECRET', social.youtube.clientSecret]]),
    x: check([['X_CLIENT_ID', social.x.clientId], ['X_CLIENT_SECRET', social.x.clientSecret], ['X_BEARER_TOKEN', social.x.bearerToken]]),
    ai: { ready: Boolean(aiProvider()), provider: aiProvider() || null, missing: aiMissing() ? [aiMissing()] : [], usage: await budgetStatus().catch(() => null) },
    plugin: check([['PLUGIN_KEY', process.env.PLUGIN_KEY?.trim()]]),
    rateLimitStore: check([['UPSTASH_REDIS_REST_URL', upstash.url], ['UPSTASH_REDIS_REST_TOKEN', upstash.token]]),
  })
})
