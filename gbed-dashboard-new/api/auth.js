// Every /api/auth/... address, served by ONE function.
//
// Vercel's Hobby plan allows 12 functions per deployment and makes one out of
// every file in api/, so the sign-in routes live in api/_auth (never served
// directly) and are picked here. vercel.json sends /api/auth/<name> to this
// file; vite.config.js does the same for local development.
//
// To add one: create api/_auth/<name>.js and list it below.
import entraCallback from './_auth/entra/callback.js'
import entraStart from './_auth/entra/start.js'
import login from './_auth/login.js'
import logout from './_auth/logout.js'
import name from './_auth/name.js'
import password from './_auth/password.js'
import providers from './_auth/providers.js'
import session from './_auth/session.js'
import { HttpError, route } from './_lib/http.js'

// A Map, so a name like "constructor" can never match something built in
const ROUTES = new Map(Object.entries({
  login,
  logout,
  name,
  password,
  providers,
  session,
  'entra/start': entraStart,
  'entra/callback': entraCallback,
}))

const notFound = route(async () => {
  throw new HttpError(404, 'Not found')
})

/** "/api/auth/entra/start?x=1" → "entra/start" (or ?route=, set by vercel.json). */
function routeName(req) {
  const url = new URL(req.originalUrl || req.url, 'http://local')
  const fromPath = url.pathname.match(/^\/api\/auth\/(.+?)\/?$/)
  return fromPath ? fromPath[1] : url.searchParams.get('route') || ''
}

export default async function auth(req, res) {
  const handler = ROUTES.get(routeName(req)) || notFound
  await handler(req, res)
}
