// GET /api/auth/providers — which sign-in methods are switched on.
// Only true/false values: no keys, URLs or IDs.
import { config, directory } from '../_lib/config.js'
import { allowMethods, route, send } from '../_lib/http.js'
import { entraReady } from '../_lib/entra.js'
import { passwordMode } from '../_lib/passwordAuth.js'

export default route(async (req, res) => {
  allowMethods(req, 'GET')
  send(res, 200, {
    code: directory().some((u) => u.codeHash),
    password: passwordMode(), // "supabase", "local" (dev fallback) or "off"
    microsoft: entraReady(),
    sessionHours: config.sessionHours,
  })
})
