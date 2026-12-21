// Every /api/social/linkedin/... address, served by ONE function (see _lib/router.js).
import callback from '../_social/linkedin/callback.js'
import connect from '../_social/linkedin/connect.js'
import disconnect from '../_social/linkedin/disconnect.js'
import { router } from '../_lib/router.js'

export default router('social/linkedin', { callback, connect, disconnect })
