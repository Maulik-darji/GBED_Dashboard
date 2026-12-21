// Every /api/ai/... address, served by ONE function (see _lib/router.js).
import draft from './_ai/draft.js'
import plan from './_ai/plan.js'
import { router } from './_lib/router.js'

export default router('ai', { draft, plan })
