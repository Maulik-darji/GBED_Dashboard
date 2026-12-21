// Serves several addresses from ONE function.
//
// Vercel's Hobby plan allows 12 functions per deployment and makes one out of
// every file in api/ (folders starting with "_" excepted). So related routes
// live in an "_" folder and one small file picks between them. vercel.json
// sends /api/<prefix>/<name> to that file with ?route=<name>; vite.config.js
// does the same for local development.
import { HttpError, route } from './http.js'

const notFound = route(async () => {
  throw new HttpError(404, 'Not found')
})

/**
 * @param {string} prefix  e.g. "auth" or "social/linkedin"
 * @param {Record<string, Function>} routes  name → handler
 */
export function router(prefix, routes) {
  // A Map, so a name like "constructor" can never match something built in
  const table = new Map(Object.entries(routes))
  const pattern = new RegExp(`^(?:.*?)/api/${prefix}/(.+?)/?$`)
  // "/api/auth/entra/start?x=1" → "entra/start" (or ?route=, set by vercel.json)
  const routeName = (req) => {
    const url = new URL(req.originalUrl || req.url, 'http://local')
    const fromPath = url.pathname.match(pattern)
    return fromPath ? fromPath[1] : url.searchParams.get('route') || ''
  }
  return async function routed(req, res) {
    const handler = table.get(routeName(req)) || notFound
    await handler(req, res)
  }
}
