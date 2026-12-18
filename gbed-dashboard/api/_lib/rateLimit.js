// Fixed-window rate limiting.
// With UPSTASH_REDIS_REST_URL/TOKEN set, counts are shared by every server
// instance (use this in production). Without them, each instance counts on its
// own, which still slows an attacker but can be spread across instances.
//
// Network-level floods (DDoS) are stopped before they reach this code by the
// hosting platform: Vercel's edge network and Firewall (see SECURITY.md).

import { config } from './config.js'
import { sha256 } from './crypto.js'
import { HttpError } from './http.js'
import { log } from './log.js'

const memory = new Map()

function memoryHit(key, windowSec) {
  const now = Date.now()
  let entry = memory.get(key)
  if (!entry || entry.reset <= now) {
    entry = { count: 0, reset: now + windowSec * 1000 }
    memory.set(key, entry)
  }
  entry.count += 1
  if (memory.size > 10000) {
    for (const [k, v] of memory) if (v.reset <= now) memory.delete(k)
  }
  return { count: entry.count, retryAfter: Math.ceil((entry.reset - now) / 1000) }
}

async function upstashHit(key, windowSec) {
  const res = await fetch(`${config.upstash.url}/multi-exec`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.upstash.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify([['INCR', key], ['EXPIRE', key, String(windowSec), 'NX'], ['TTL', key]]),
    signal: AbortSignal.timeout(1500),
  })
  if (!res.ok) throw new Error(`upstash ${res.status}`)
  const [incr, , ttl] = await res.json() // [{ result }, { result }, { result }]
  if (!Number.isFinite(Number(incr?.result))) throw new Error('upstash: unexpected reply')
  return { count: Number(incr.result), retryAfter: Math.max(Number(ttl?.result) || windowSec, 1) }
}

// Keys are hashed so emails and IPs are never stored in plain text.
const keyFor = (bucket, id) => `gbed:rl:${bucket}:${sha256(String(id)).toString('base64url').slice(0, 32)}`

async function hit(bucket, id, windowSec) {
  const key = keyFor(bucket, id)
  if (config.upstash.url && config.upstash.token) {
    try {
      return await upstashHit(key, windowSec)
    } catch (err) {
      log.warn('ratelimit.shared_store_unavailable', { reason: err.message })
    }
  }
  return memoryHit(key, windowSec)
}

/** "14 min 5 s", "40 s": how long until the limit resets. Exported for tests. */
export function waitText(seconds) {
  const s = Math.max(1, Math.ceil(seconds))
  const m = Math.floor(s / 60)
  const rest = s % 60
  return m ? `${m} min${rest ? ` ${rest} s` : ''}` : `${s} s`
}

/**
 * Count one request for `id` in `bucket`; throw 429 once it is over `max`
 * within `windowSec` seconds.
 * @param {string} bucket what is being limited, e.g. "login-email"
 * @param {string} id who, e.g. an IP or an email (hashed before storing)
 * @throws {HttpError} 429 with a Retry-After header
 */
export async function limit(bucket, id, max, windowSec) {
  const { count, retryAfter } = await hit(bucket, id, windowSec)
  if (count > max) {
    log.warn('ratelimit.blocked', { bucket, count, max, retryAfter })
    throw new HttpError(429, `Too many attempts. Try again in ${waitText(retryAfter)}.`, { 'Retry-After': String(retryAfter) })
  }
}

/** Tests only: forget all local counts. */
export function resetRateLimits() {
  memory.clear()
}
