// Every secret and setting the server uses. Values come ONLY from environment
// variables (Vercel → Project → Settings → Environment Variables, or .env.local
// for local work). Nothing here is ever sent to the browser: the browser only
// learns whether a feature is switched on (see integrations/status.js).
//
// The full list, with notes, is in .env.example.

import { log } from './log.js'

const env = (name) => {
  const v = process.env[name]
  return typeof v === 'string' && v.trim() ? v.trim() : ''
}

export const config = {
  // ---- Sessions (required) ----
  // Long random string (64+ chars) used to sign the sign-in cookie.
  // Changing it signs everyone out.
  sessionSecret: env('SESSION_SECRET'),
  // How long a sign-in lasts: default 30 days, at most 90. Removing or blocking
  // someone, or resetting their password, still signs them out at once.
  sessionHours: Math.min(Math.max(Number(env('SESSION_HOURS')) || 720, 1), 2160),

  // ---- Database: Supabase (placeholder until the Pro plan is bought) ----
  supabase: {
    url: env('SUPABASE_URL'),
    anonKey: env('SUPABASE_ANON_KEY'), // used only server-side here, for the sign-in exchange
    serviceRoleKey: env('SUPABASE_SERVICE_ROLE_KEY'), // full DB access: server only, never the browser
  },

  // Email domains an admin may add people with (Settings → Users), comma separated
  accountDomains: (env('ACCOUNT_EMAIL_DOMAINS') || 'patelinfra.com').toLowerCase().split(',').map((d) => d.trim()).filter(Boolean),

  // ---- Microsoft Entra ID sign-in (through Supabase Auth's "Azure" provider) ----
  // Set ENTRA_ENABLED=true once the Azure provider is configured in Supabase.
  entra: {
    enabled: env('ENTRA_ENABLED') === 'true',
    tenantId: env('ENTRA_TENANT_ID'), // configured in Supabase; kept here for reference and checks
    allowedDomains: env('ENTRA_ALLOWED_DOMAINS').toLowerCase().split(',').map((d) => d.trim()).filter(Boolean),
  },

  // ---- Social platform APIs (placeholders) ----
  social: {
    linkedin: { clientId: env('LINKEDIN_CLIENT_ID'), clientSecret: env('LINKEDIN_CLIENT_SECRET') },
    meta: { appId: env('META_APP_ID'), appSecret: env('META_APP_SECRET') }, // Facebook + Instagram
    youtube: { apiKey: env('YOUTUBE_API_KEY'), clientId: env('GOOGLE_CLIENT_ID'), clientSecret: env('GOOGLE_CLIENT_SECRET') },
    x: { clientId: env('X_CLIENT_ID'), clientSecret: env('X_CLIENT_SECRET'), bearerToken: env('X_BEARER_TOKEN') },
  },

  // ---- Shared rate-limit store (strongly recommended in production) ----
  // Without it, limits are kept per server instance only.
  upstash: { url: env('UPSTASH_REDIS_REST_URL'), token: env('UPSTASH_REDIS_REST_TOKEN') },
}

// The people who can sign in, until the directory moves to Supabase.
// GBED_USERS is a JSON array; each code is stored only as a scrypt hash made
// with `npm run hash-password`. Example (one line in the env var):
// [{"email":"a@patelinfra.com","name":"A","role":"admin","department":"Management","codeHash":"scrypt:..."}]
let cachedUsers
export function directory() {
  if (cachedUsers) return cachedUsers
  let list = []
  try {
    list = JSON.parse(env('GBED_USERS') || '[]')
  } catch {
    log.error('config.gbed_users_invalid_json', { hint: 'GBED_USERS must be one line of JSON. See .env.example.' })
  }
  const raw = Array.isArray(list) ? list : []
  cachedUsers = raw
    .filter((u) => u && typeof u.email === 'string' && ['admin', 'team'].includes(u.role))
    .map((u, i) => ({
      id: Number(u.id) || i + 1,
      email: u.email.trim().toLowerCase(),
      name: String(u.name || u.email).slice(0, 80),
      role: u.role,
      department: String(u.department || '').slice(0, 80),
      codeHash: typeof u.codeHash === 'string' ? u.codeHash : '',
    }))
  // Point at a broken entry early instead of a mysterious "wrong code" later
  if (cachedUsers.length < raw.length) {
    log.warn('config.gbed_users_skipped', { skipped: raw.length - cachedUsers.length, hint: 'Each entry needs email and role "admin" or "team".' })
  }
  log.debug('config.directory_loaded', { people: cachedUsers.length })
  return cachedUsers
}

/** The directory entry for `email` (case-insensitive), or null. */
export function findUser(email) {
  const e = String(email || '').trim().toLowerCase()
  return directory().find((u) => u.email === e) || null
}

// Refuse to run with a weak or missing session secret.
export function requireSessionSecret() {
  if (config.sessionSecret.length < 32) {
    throw new Error('SESSION_SECRET is missing or shorter than 32 characters. See .env.example.')
  }
  return config.sessionSecret
}

/** Tests only: read GBED_USERS again on the next call. */
export function resetDirectoryCache() {
  cachedUsers = undefined
}
