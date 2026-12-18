# Security model

## What is protected, and how

| Threat | Protection |
| --- | --- |
| Secrets read with "Inspect" / from the JS bundle | Secrets live only in server environment variables read by `api/`. The browser bundle contains no codes, hashes, keys or secret names (checked on every build — see below). |
| Stolen or guessed sign-in codes | Codes are stored only as scrypt hashes (salted, ~50 ms per guess). 5 attempts per account and 20 per IP every 15 minutes, then HTTP 429. |
| Finding out who has an account | The same answer and the same timing for an unknown email and a wrong code. |
| Making yourself admin in the browser | The role is inside an HMAC-SHA256-signed cookie and re-checked against the directory on every request. Nothing about the session is in localStorage. |
| Session theft by script (XSS) | Cookie is `HttpOnly`, `Secure`, `SameSite=Strict`, `__Host-` prefixed, 8 hours max. Strict Content-Security-Policy: scripts only from this site, no inline scripts, no `eval`. |
| Cross-site request forgery | SameSite=Strict cookie + Origin / Sec-Fetch-Site checks + JSON-only request bodies. |
| Injection (SQL, NoSQL, script, header) | Strict input validation (types, formats, lengths); 8 KB body limit; React escapes all text; links pass `safeUrl()` (no `javascript:`); the DB helper only uses parameterised PostgREST queries and validated table names. |
| Clickjacking | `X-Frame-Options: DENY` and CSP `frame-ancestors 'none'`. |
| Downgrade / sniffing | HSTS (2 years, preload), `upgrade-insecure-requests`, `X-Content-Type-Options: nosniff`. |
| Leaking errors | Unexpected errors are logged on the server; the browser only gets a generic message. No source maps are published. |
| Direct database access | Supabase tables have Row Level Security on and no anon policies; only the server (service-role key) reads or writes. |

## DDoS and abuse — what the code can and can't do

No application code can absorb a large network flood: that is the hosting
platform's job. On Vercel:

1. **Vercel Firewall** (on by default) mitigates network-level (L3/L4) and many
   L7 floods at the edge before they reach the app.
2. Turn on **Attack Challenge Mode** in Vercel → Firewall during an attack.
3. Add **WAF rate-limit rules** (Pro plan) for `/api/*`, e.g. 100 requests / minute / IP.
4. Optionally put Cloudflare in front for extra L7 protection and bot management.
5. Set `UPSTASH_REDIS_REST_URL/TOKEN` so sign-in limits are shared across all
   server instances (without it each instance counts separately).

## Before going live — checklist

- [ ] **Change every sign-in code.** The old codes were public in earlier builds and
      in git history. Make new ones with `npm run hash-code`.
- [ ] Replace `admin@gmail.com` with a company address.
- [ ] Set `SESSION_SECRET` (64+ random chars) and `APP_ORIGIN` in Vercel.
- [ ] Take down any old GitHub Pages deployment (it contains the old codes).
- [ ] Turn on Upstash rate limiting and Vercel WAF rules.
- [ ] Enable Vercel deployment protection for preview deployments.
- [ ] When Supabase is live: run `supabase/schema.sql`, move the team directory
      and page permissions to the database, and enforce them in `api/` routes.

## Known limits (current demo stage)

- Dashboard data (posts, approvals, media) is still demo data kept in the browser.
  Real data must come through `api/` routes that call `requireUser()`; once it
  does, page permissions are enforced by the server, not only hidden in the UI.
- Sessions are stateless: signing out clears the cookie, but a copied cookie
  stays valid until it expires (max 8 h). Rotating `SESSION_SECRET` ends all
  sessions at once. A server-side session table can be added with Supabase.

## Checking the bundle for secrets

```bash
npm run build && grep -rE "codeHash|scrypt:|SESSION_SECRET|SERVICE_ROLE|GBED_USERS" dist && echo "LEAK" || echo "clean"
```

## Reporting a problem

Email the GBED admin. Please do not open a public issue for security problems.
