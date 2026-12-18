// GET /api/health — for uptime monitors. Says nothing about configuration.
import { route, send } from './_lib/http.js'

export default route(async (req, res) => send(res, 200, { ok: true }))
