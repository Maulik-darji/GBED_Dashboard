// Every platform this copy can really post to. Each publisher has:
//   id, name          matches src/config/platforms.js channels
//   env               the settings it needs (names only are ever sent to the browser)
//   ready()           are those settings filled in?
//   problems(post)    reasons this post cannot go to this platform (empty = fine)
//   warnings(post)    things to know that do not stop it (optional)
//   whoami()          checks the token by asking whose account it is
//   describe(post)    what would be sent, for test runs (never contains a token)
//   publish(post)     posts it for real and returns { id, url }

import linkedin from './linkedin.js'
import { facebook, instagram } from './meta.js'
import x from './x.js'
import youtube from './youtube.js'

export const publishers = { linkedin, facebook, instagram, x, youtube }
export const CHANNELS = Object.keys(publishers)

/** Safe to send to the browser: names of missing settings, never their values. */
export function publisherStatus(p) {
  const ready = p.ready()
  const missing = p.env.filter((k) => !process.env[k]?.trim())
  return {
    id: p.id,
    name: p.name,
    ready,
    missing,
    hint: ready ? '' : p.notReady?.() || '',
    ...(p.connection && { connection: p.connection() }),
    optional: p.optionalEnv || [],
    limit: p.limit,
    supports: p.supports,
    costNote: p.costNote || '',
  }
}

export function checkPost(channel, post) {
  const p = publishers[channel]
  if (!p) return { problems: ['Unknown platform.'], warnings: [] }
  const how = p.notReady?.() || `add ${p.env.filter((k) => !process.env[k]?.trim()).join(', ')} to .env.local`
  const problems = [...(p.ready() ? [] : [`${p.name} is not connected: ${how}.`]), ...p.problems(post)]
  return { problems, warnings: p.warnings?.(post) || [] }
}

/** Let publishers load saved connections (LinkedIn) before ready() is asked. */
export async function preparePublishers(channels = CHANNELS) {
  await Promise.all(channels.map((c) => publishers[c]?.prepare?.()))
}
