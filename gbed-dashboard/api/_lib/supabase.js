// Server-only Supabase access. PLACEHOLDER until the database is connected.
//
// Uses the service-role key, which skips Row Level Security, so it must only
// ever run here on the server, after requireUser() has checked who is asking.
// Always pass values as query parameters (never build filters by gluing user
// text into strings) — PostgREST escapes them, which prevents SQL injection.
//
// Example, once tables exist (see supabase/schema.sql):
//   const posts = await db('posts', { query: { company_id: `eq.${companyId}`, select: '*' } })

import { config } from './config.js'

export const dbReady = () => Boolean(config.supabase.url && config.supabase.serviceRoleKey)

export async function db(table, { method = 'GET', query = {}, body, upsert = false } = {}) {
  if (!dbReady()) throw new Error('Database is not configured (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).')
  if (!/^[a-z_][a-z0-9_]{0,62}$/.test(table)) throw new Error('Bad table name')

  const url = new URL(`/rest/v1/${table}`, config.supabase.url)
  for (const [k, v] of Object.entries(query)) url.searchParams.set(k, String(v))

  const res = await fetch(url, {
    method,
    headers: {
      apikey: config.supabase.serviceRoleKey,
      // New secret keys (sb_secret_…) go in apikey only; the legacy
      // service_role key is a JWT and is also sent as the bearer token.
      ...(config.supabase.serviceRoleKey.startsWith('sb_') ? {} : { Authorization: `Bearer ${config.supabase.serviceRoleKey}` }),
      'Content-Type': 'application/json',
      Prefer: upsert ? 'return=representation,resolution=merge-duplicates' : 'return=representation',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  })
  if (!res.ok) throw new Error(`database ${res.status}`) // details stay in server logs
  return res.status === 204 ? null : res.json()
}
