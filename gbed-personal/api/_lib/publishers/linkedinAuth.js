// "Connect LinkedIn": the 3-legged OAuth flow that gets a token for posting to
// your own LinkedIn profile, so you never copy a token by hand.
//
// Follows LinkedIn's docs on Microsoft Learn:
//   learn.microsoft.com/linkedin/shared/authentication/authorization-code-flow
//   learn.microsoft.com/linkedin/consumer/integrations/self-serve/share-on-linkedin
//   learn.microsoft.com/linkedin/consumer/integrations/self-serve/sign-in-with-linkedin-v2
//
// Set up once (free, no LinkedIn review):
//   1. linkedin.com/developers/apps → Create app.
//   2. Products tab → add "Sign In with LinkedIn using OpenID Connect" and
//      "Share on LinkedIn" (gives openid, profile, w_member_social).
//   3. Auth tab → Authorized redirect URLs → add
//        http://localhost:5174/personal/api/social/linkedin/callback
//      (and the same path on APP_ORIGIN when deployed).
//   4. Copy Client ID / Primary Client Secret into LINKEDIN_CLIENT_ID and
//      LINKEDIN_CLIENT_SECRET in .env.local, restart, press "Connect LinkedIn".
//
// The token lasts 60 days (LinkedIn gives no long-lived tokens to self-serve
// apps); press Connect again before then. It is saved encrypted with a key made
// from SESSION_SECRET: in Supabase (app_settings 'linkedin_connection') when
// connected, otherwise in .data/linkedin-connection.json. It never reaches the
// browser; the browser only learns the profile name and the expiry date.

import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { requireSessionSecret } from '../config.js'
import { b64url, hmac, randomToken, safeEqual, sha256 } from '../crypto.js'
import { log, maskEmail } from '../log.js'
import { db, dbReady } from '../supabase.js'
import { PublishError, request } from './net.js'

export const SCOPES = ['openid', 'profile', 'w_member_social']
const AUTHORIZE = 'https://www.linkedin.com/oauth/v2/authorization'
const TOKEN = 'https://www.linkedin.com/oauth/v2/accessToken'
const USERINFO = 'https://api.linkedin.com/v2/userinfo'
const KEY = 'linkedin_connection'
const STATE_MINUTES = 10

const env = (k) => process.env[k]?.trim() || ''
export const clientId = () => env('LINKEDIN_CLIENT_ID')
const clientSecret = () => env('LINKEDIN_CLIENT_SECRET')
/** Are the app's Client ID and Secret filled in? Then "Connect LinkedIn" works. */
export const canConnect = () => Boolean(clientId() && clientSecret())

const file = () => process.env.LINKEDIN_CONNECTION_FILE || path.resolve('.data', 'linkedin-connection.json')
const onVercel = () => Boolean(process.env.VERCEL)

// ---- the OAuth state ------------------------------------------------------
// LinkedIn sends the browser back from linkedin.com, and our session cookie is
// SameSite=Strict, so it does not come along. The state cookie carries who
// started the flow instead: signed, 10 minutes, and only the same browser has
// it. Its random part must also equal the `state` LinkedIn hands back (CSRF).

/** Make { state, cookieValue } for `email`. */
export function newState(email, now = Date.now()) {
  const state = randomToken(24)
  const body = b64url(JSON.stringify({ state, email, exp: now + STATE_MINUTES * 60_000 }))
  return { state, cookieValue: `${body}.${b64url(hmac(requireSessionSecret(), `linkedin-state:${body}`))}` }
}

/** The email that started the flow, or null if the cookie/state do not match. */
export function checkState(cookieValue, state, now = Date.now()) {
  const [body, sig] = String(cookieValue || '').split('.')
  if (!body || !sig || !state) return null
  if (!safeEqual(sig, b64url(hmac(requireSessionSecret(), `linkedin-state:${body}`)))) return null
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'))
    if (!p.exp || now > p.exp || typeof p.email !== 'string') return null
    return safeEqual(String(p.state), String(state)) ? p.email : null
  } catch {
    return null
  }
}

/** Step 2 of the docs: where to send the browser. */
export function authorizeUrl(redirectUri, state) {
  const u = new URL(AUTHORIZE)
  u.search = new URLSearchParams({ response_type: 'code', client_id: clientId(), redirect_uri: redirectUri, state, scope: SCOPES.join(' ') }).toString()
  return u.toString()
}

const fromTokenReply = (data, now) => {
  if (!data?.access_token) throw new PublishError('LinkedIn did not return an access token.')
  return {
    accessToken: data.access_token,
    expiresAt: new Date(now + (Number(data.expires_in) || 60 * 86400) * 1000).toISOString(),
    // Only some partner apps get refresh tokens; kept when LinkedIn sends one
    refreshToken: data.refresh_token || '',
    refreshExpiresAt: data.refresh_token ? new Date(now + (Number(data.refresh_token_expires_in) || 0) * 1000).toISOString() : '',
    scope: String(data.scope || ''),
  }
}

/** Step 3: trade the code for a token, then ask whose profile it is. */
export async function exchangeCode(code, redirectUri, now = Date.now()) {
  const { data } = await request('LinkedIn', TOKEN, {
    method: 'POST',
    form: { grant_type: 'authorization_code', code, client_id: clientId(), client_secret: clientSecret(), redirect_uri: redirectUri },
  })
  const token = fromTokenReply(data, now)
  const { data: me } = await request('LinkedIn', USERINFO, { headers: { Authorization: `Bearer ${token.accessToken}` } })
  if (!me?.sub) throw new PublishError('LinkedIn did not say whose profile this is. Check that the app has "Sign In with LinkedIn using OpenID Connect".')
  if (token.scope && !token.scope.split(/[ ,]/).includes('w_member_social')) {
    throw new PublishError('LinkedIn did not grant posting (w_member_social). Add the "Share on LinkedIn" product to the app, then connect again.')
  }
  return { ...token, sub: me.sub, name: me.name || [me.given_name, me.family_name].filter(Boolean).join(' ') || 'Your profile', picture: me.picture || '' }
}

// ---- storage (encrypted) --------------------------------------------------
const aesKey = () => sha256(`linkedin-connection:${requireSessionSecret()}`)

export function seal(obj) {
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', aesKey(), iv)
  const data = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()])
  return { v: 1, iv: b64url(iv), tag: b64url(c.getAuthTag()), data: b64url(data) }
}

export function unseal(box) {
  if (!box || box.v !== 1) return null
  try {
    const d = createDecipheriv('aes-256-gcm', aesKey(), Buffer.from(box.iv, 'base64url'))
    d.setAuthTag(Buffer.from(box.tag, 'base64url'))
    return JSON.parse(Buffer.concat([d.update(Buffer.from(box.data, 'base64url')), d.final()]).toString('utf8'))
  } catch {
    log.warn('linkedin.connection_unreadable', { hint: 'SESSION_SECRET changed since LinkedIn was connected. Connect again.' })
    return null
  }
}

let cache // undefined = not loaded yet, null = none saved
let loadedAt = 0
let refreshTriedAt = 0
const KEEP_MS = 60_000 // another server may have connected or disconnected since

async function readBox() {
  if (dbReady()) {
    const rows = await db('app_settings', { query: { select: 'value', key: `eq.${KEY}`, limit: 1 } })
    return rows[0]?.value || null
  }
  if (onVercel()) return null
  try {
    return JSON.parse(await fs.readFile(file(), 'utf8'))
  } catch (err) {
    if (err.code === 'ENOENT') return null
    throw err
  }
}

async function writeBox(box) {
  if (dbReady()) {
    if (box === null) return db('app_settings', { method: 'DELETE', query: { key: `eq.${KEY}` } })
    await db('app_settings', { method: 'POST', query: { on_conflict: 'key' }, body: { key: KEY, value: box }, upsert: true })
    return
  }
  if (onVercel()) throw new PublishError('Saving the LinkedIn connection needs the database, which is not connected yet.')
  if (box === null) return fs.rm(file(), { force: true })
  await fs.mkdir(path.dirname(file()), { recursive: true })
  const tmp = `${file()}.${process.pid}.tmp`
  await fs.writeFile(tmp, JSON.stringify(box), { mode: 0o600 })
  await fs.rename(tmp, file())
}

/** Load the saved connection into memory (call before using connection()). */
export async function loadConnection({ fresh = false } = {}) {
  if (cache !== undefined && !fresh && Date.now() - loadedAt < KEEP_MS) return cache
  try {
    cache = unseal(await readBox())
    loadedAt = Date.now()
  } catch (err) {
    log.error('linkedin.connection_load_failed', { reason: err.message })
    return cache // what was known before; a failed read is tried again next time, never "not connected"
  }
  await refreshIfDue()
  return cache
}

/** The saved connection already in memory, or null. Synchronous on purpose. */
export const connection = () => cache || null

/** A usable access token from the saved connection, or ''. */
export function connectedToken(now = Date.now()) {
  const c = connection()
  return c && Date.parse(c.expiresAt) > now ? c.accessToken : ''
}

export async function saveConnection(conn, by) {
  const value = { ...conn, connectedAt: new Date().toISOString(), connectedBy: by }
  await writeBox(seal(value))
  cache = value
  loadedAt = Date.now()
  log.info('linkedin.connected', { by: maskEmail(by), expiresAt: value.expiresAt })
  return value
}

export async function clearConnection(by) {
  await writeBox(null)
  cache = null
  loadedAt = Date.now()
  log.info('linkedin.disconnected', { by: maskEmail(by) })
}

// Programmatic refresh (only for apps LinkedIn has enabled it for): renew a
// week before the access token runs out, while the refresh token is valid.
async function refreshIfDue(now = Date.now()) {
  const c = cache
  if (!c?.refreshToken || !canConnect()) return
  if (Date.parse(c.expiresAt) - now > 7 * 86400_000) return
  if (c.refreshExpiresAt && Date.parse(c.refreshExpiresAt) <= now) return
  if (now - refreshTriedAt < 60 * 60_000) return // at most one try an hour
  refreshTriedAt = now
  try {
    const { data } = await request('LinkedIn', TOKEN, {
      method: 'POST',
      form: { grant_type: 'refresh_token', refresh_token: c.refreshToken, client_id: clientId(), client_secret: clientSecret() },
    })
    const next = { ...c, ...fromTokenReply(data, now) }
    if (!next.refreshToken) next.refreshToken = c.refreshToken
    await writeBox(seal(next))
    cache = next
    log.info('linkedin.refreshed', { expiresAt: next.expiresAt })
  } catch (err) {
    log.warn('linkedin.refresh_failed', { reason: err.message })
  }
}

/** What the browser may know: never the token. */
export function connectionInfo(now = Date.now()) {
  const c = connection()
  if (!c) return { canConnect: canConnect(), connected: false }
  const ms = Date.parse(c.expiresAt) - now
  return {
    canConnect: canConnect(),
    connected: ms > 0,
    expired: ms <= 0,
    name: c.name,
    expiresAt: c.expiresAt,
    daysLeft: Math.max(0, Math.floor(ms / 86400_000)),
    connectedAt: c.connectedAt,
  }
}

/** Tests only: forget what is in memory. */
export function resetConnectionCache() {
  cache = undefined
  refreshTriedAt = 0
}
