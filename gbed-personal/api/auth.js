// Every /api/auth/... address, served by ONE function (see _lib/router.js).
// To add one: create api/_auth/<name>.js and list it below.
import entraCallback from './_auth/entra/callback.js'
import entraStart from './_auth/entra/start.js'
import login from './_auth/login.js'
import logout from './_auth/logout.js'
import name from './_auth/name.js'
import providers from './_auth/providers.js'
import session from './_auth/session.js'
import signup from './_auth/signup.js'
import { router } from './_lib/router.js'

export default router('auth', {
  login,
  logout,
  name,
  providers,
  session,
  signup,
  'entra/start': entraStart,
  'entra/callback': entraCallback,
})
