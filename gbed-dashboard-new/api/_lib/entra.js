// Microsoft Entra ID (Azure AD) sign-in, through Supabase Auth's "Azure" provider.
// PLACEHOLDER until the Supabase Pro plan is bought. To switch it on:
//   1. Entra admin center → App registrations → New registration
//      Redirect URI (Web): https://<project>.supabase.co/auth/v1/callback
//   2. Supabase → Authentication → Providers → Azure: paste the Application
//      (client) ID, a client secret, and the tenant URL
//      https://login.microsoftonline.com/<ENTRA_TENANT_ID>
//   3. Supabase → Authentication → URL Configuration → Redirect URLs: add
//      https://<this site>/api/auth/entra/callback
//   4. Set SUPABASE_URL, SUPABASE_ANON_KEY, ENTRA_TENANT_ID,
//      ENTRA_ALLOWED_DOMAINS and ENTRA_ENABLED=true in Vercel.
// The person must also be in the GBED directory, which decides their role.
//
// The whole exchange happens on the server (PKCE): the browser never sees a
// Supabase or Microsoft token, only our own session cookie at the end.

import { config } from './config.js'
import { b64url, randomToken, sha256 } from './crypto.js'

export const entraReady = () =>
  Boolean(config.entra.enabled && config.supabase.url && config.supabase.anonKey && config.entra.allowedDomains.length)

export function pkcePair() {
  const verifier = randomToken(48)
  return { verifier, challenge: b64url(sha256(verifier)) }
}

export function authorizeUrl(redirectTo, challenge) {
  const u = new URL('/auth/v1/authorize', config.supabase.url)
  u.searchParams.set('provider', 'azure')
  u.searchParams.set('redirect_to', redirectTo)
  u.searchParams.set('scopes', 'openid email profile')
  u.searchParams.set('code_challenge', challenge)
  u.searchParams.set('code_challenge_method', 's256')
  return u.toString()
}

// Swap the one-time code for the Supabase session and return the verified email.
export async function exchangeCode(code, verifier) {
  const res = await fetch(new URL('/auth/v1/token?grant_type=pkce', config.supabase.url), {
    method: 'POST',
    headers: { apikey: config.supabase.anonKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ auth_code: code, code_verifier: verifier }),
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) throw new Error(`token exchange failed: ${res.status}`)
  const data = await res.json()
  const email = String(data?.user?.email || '').toLowerCase()
  const confirmed = Boolean(data?.user?.email_confirmed_at || data?.user?.confirmed_at)
  const meta = data?.user?.user_metadata || {}
  const name = String(meta.full_name || meta.name || '').slice(0, 80)
  return { email, confirmed, name }
}

export const domainAllowed = (email) => config.entra.allowedDomains.includes(email.split('@')[1] || '')
