# GBED Dashboard: handover guide for the IT team

This is the starting point for anyone who takes over this code. Read it once
top to bottom (about 15 minutes). Security details are in [../SECURITY.md](../SECURITY.md).

---

## 1. What it is

An internal web app for Patel Infrastructure's GBED team: social media
planning, approvals, research and audit tracking.

| Part | Technology | Folder |
| --- | --- | --- |
| Web pages (runs in the browser) | React 19, Vite, Tailwind CSS, Zustand | `src/` |
| Server (runs on Vercel) | Node.js serverless functions, no framework, no extra packages | `api/` |
| Tests | Node's built-in test runner (`node --test`) | `tests/` |
| Database (planned) | Supabase Postgres | `supabase/schema.sql` |
| Hosting | Vercel (`vercel.json`) | — |

The server has **zero npm dependencies**: only Node's own `crypto`, `fetch`
and `stream`. There is nothing extra to patch or audit.

---

## 2. How a sign-in works (end to end)

```
Browser                                   Server (api/)
───────                                   ─────────────
Login.jsx  ── POST /api/auth/login ──▶    route()            gives req.id + req.log
           { email, code }                assertSameOrigin   blocks other websites
                                          limit()            5 tries / account, 20 / IP, per 15 min
                                          parseLoginBody     validates email + 6-digit code
                                          verifySecret       scrypt hash check (GBED_USERS)
                                          startSession       sets signed HttpOnly cookie
           ◀── 200 { user } ──────────
authStore  keeps `user` in memory only

On every page load:
main.jsx → authStore.init() ── GET /api/auth/session ──▶ currentUser(): checks the cookie
                                                          signature, then looks the email
                                                          up in the directory again
```

The browser never decides who is signed in or what role they have; it only
displays what `/api/auth/session` says.

---

## 3. Folder map

```
gbed-dashboard/
├── api/                      SERVER — every file here except _folders/ is a URL
│   ├── _lib/                 shared helpers (never served)
│   │   ├── config.js         ALL settings and secrets, read from env vars
│   │   ├── http.js           route() wrapper, HttpError, body reading, CSRF check
│   │   ├── log.js            structured JSON logging, auto-redaction
│   │   ├── session.js        signed session cookie, requireUser()
│   │   ├── crypto.js         scrypt code hashing, HMAC
│   │   ├── rateLimit.js      attempt limits (memory or Upstash Redis)
│   │   ├── entra.js          Microsoft Entra ID via Supabase (switched off)
│   │   └── supabase.js       server-only database helper (placeholder)
│   ├── auth.js               picks the /api/auth/... route (one Vercel function)
│   ├── _auth/login.js        POST /api/auth/login
│   ├── _auth/logout.js       POST /api/auth/logout
│   ├── _auth/session.js      GET  /api/auth/session
│   ├── _auth/providers.js    GET  /api/auth/providers
│   ├── _auth/entra/start.js  GET  /api/auth/entra/start
│   ├── _auth/entra/callback.js GET /api/auth/entra/callback
│   ├── integrations/status.js GET /api/integrations/status (admin)
│   └── health.js             GET  /api/health
├── src/                      BROWSER
│   ├── services/api.js       the ONLY place the browser calls the server
│   ├── store/authStore.js    who is signed in (from the server)
│   ├── pages/, components/   screens and UI pieces
│   └── data/                 demo data (to be replaced by API calls)
├── tests/                    automated tests (see section 6)
├── scripts/                  hash-code, new-secret, check-bundle
├── supabase/schema.sql       starter database schema
├── .env.example              every setting, with notes
└── vercel.json               security headers, routing, caching
```

---

## 4. Running it

```bash
cd gbed-dashboard
npm ci
cp .env.example .env.local      # fill in SESSION_SECRET and GBED_USERS
npm run dev                     # http://localhost:5173 (pages + api together)
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Local server; `api/` routes run inside it |
| `npm test` | All automated tests (about 1 second) |
| `npm run test:watch` | Re-runs tests on every save |
| `npm run check` | Lint + tests + build + secret scan: the same as CI. Run before every push. |
| `npm run hash-code` | New 6-digit sign-in code and its hash for `GBED_USERS` |
| `npm run new-secret` | A value for `SESSION_SECRET` |

---

## 5. Debugging

### Every request has an ID
- Each API reply has an `X-Request-Id` header, and error replies include
  `requestId` in the JSON.
- For server faults (500) the user sees `(ref: 1a2b3c4d)` at the end of the
  message. Ask for it.
- On Vercel the ID is Vercel's own request ID, so it matches Vercel's logs.

### Finding the log lines
Vercel → Project → **Logs**, then search for the ref or ID. Every line is JSON:

```json
{"time":"2026-12-15T09:12:03.120Z","level":"warn","event":"auth.login.failed","requestId":"bom1::abc…","ip":"203.0.113.10","email":"pr***@patelinfra.com","reason":"wrong_code"}
{"time":"2026-12-15T09:12:03.121Z","level":"warn","event":"http.request","requestId":"bom1::abc…","method":"POST","path":"/api/auth/login","status":401,"ms":61}
```

Locally the same lines print in a short readable form in the terminal.

### More detail
Set `LOG_LEVEL=debug` (in `.env.local`, or in Vercel temporarily) to also see
why sessions are refused: `session.refused` with reason `expired`,
`bad_signature`, `malformed` and so on.

### Log events

| Event | Level | Meaning |
| --- | --- | --- |
| `http.request` | info/warn/error | One per request: method, path, status, ms |
| `http.unhandled_error` | error | A bug: full error and stack trace (the user only saw "Something went wrong") |
| `auth.login.succeeded` | info | Who signed in, and how (`code` or `microsoft`) |
| `auth.login.failed` | warn | `reason`: `wrong_code` or `unknown_email` (the user always sees the same message) |
| `auth.logout` | info | Who signed out |
| `ratelimit.blocked` | warn | Too many tries: `bucket` says which limit |
| `ratelimit.shared_store_unavailable` | warn | Upstash unreachable; local counts used |
| `session.refused` | debug | Why a cookie was not accepted |
| `session.user_removed` | info | Valid cookie, but the person is no longer in `GBED_USERS` |
| `config.gbed_users_invalid_json` | error | `GBED_USERS` cannot be read: **nobody can sign in** |
| `config.gbed_users_skipped` | warn | Some `GBED_USERS` entries are missing an email or have a bad role |
| `auth.entra.*` | warn/error | Microsoft sign-in problems |

Fields named like secrets (`code`, `password`, `token`, `secret`, `cookie`,
`key`, `hash`, …) are always written as `[redacted]`, and emails in failure
logs are masked. It is safe to share log lines.

### Common problems

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Everyone gets "That email and code do not match" | `GBED_USERS` missing or broken (look for `config.gbed_users_invalid_json`) | Fix the JSON in Vercel and redeploy |
| Everyone was signed out at once | `SESSION_SECRET` was changed | Expected; sign in again |
| 500 error, and the logs say SESSION_SECRET is missing or short | Secret not set in this environment (Preview vs Production) | Add it in Vercel for that environment |
| "Too many attempts" | 5 tries per account or 20 per IP in 15 minutes | Wait 15 minutes, or clear the key in Upstash |
| 403 "Forbidden" on sign-in | Request from another origin, or `APP_ORIGIN` doesn't match the real domain | Set `APP_ORIGIN` to the exact site address |
| Sign-in works locally, fails on GitHub Pages | Pages can't run `api/` | Use Vercel |
| Browser console shows a CSP error | A new external script, font or API host isn't allowed | Add the host to `Content-Security-Policy` in `vercel.json` (as narrowly as possible) |

In the browser during `npm run dev`, failed API calls are also printed in the
console as `[api] POST /auth/login → 401 { requestId, error }`.

---

## 6. Tests

```bash
npm test                          # everything
node --test tests/login.test.js   # one file
TEST_LOG_LEVEL=debug npm test     # show server logs while testing
```

- `tests/setup.js` creates fake users and secrets (no real data, no network).
- `tests/helpers.js` has `call(route, { method, body, headers })`, which runs a
  route the same way Vercel would and returns `{ status, json, headers, cookies }`.

| File | Covers |
| --- | --- |
| `crypto.test.js` | Code hashing, no timing leak for unknown accounts |
| `http.test.js` | Body limits, JSON-only, CSRF check, cookies, error replies hide internals |
| `session.test.js` | Forged and expired cookies, role always taken from the directory |
| `login.test.js` | Sign-in, injection attempts, same reply for unknown and wrong, lockouts, sign-out |
| `routes.test.js` | Admin-only routes, integrations never return values, Microsoft sign-in switched off |
| `support.test.js` | Log redaction, rate limiter, `safeUrl` blocks `javascript:` links |

The tests were checked by breaking the code on purpose: accepting any code,
skipping the signature or origin check, trusting the role in the cookie, and
allowing `javascript:` links. The suite failed every time.

**Rule:** every bug fix gets a test that fails before the fix and passes after.

---

## 7. Adding a new API route (template)

Create `api/<name>.js`; the file path becomes `/api/<name>`.

```js
// GET /api/posts?company=pi — posts for one company. Team and admin.
import { HttpError, allowMethods, clientIp, route, send } from './_lib/http.js'
import { limit } from './_lib/rateLimit.js'
import { requireUser } from './_lib/session.js'
import { db } from './_lib/supabase.js'

export default route(async (req, res) => {
  allowMethods(req, 'GET')
  const user = requireUser(req, 'admin', 'team')     // 1. who is asking (401/403)
  await limit('posts', clientIp(req), 120, 60)        // 2. rate limit
  const company = new URL(req.url, 'http://x').searchParams.get('company') || ''
  if (!/^[a-z0-9-]{1,40}$/.test(company)) throw new HttpError(400, 'Unknown company.') // 3. validate
  const posts = await db('posts', { query: { company_id: `eq.${company}`, select: '*' } }) // 4. parameterised query
  req.log.info('posts.listed', { email: user.email, company, count: posts.length })      // 5. log
  send(res, 200, { posts })
})
```

For routes that **change** data (POST, PUT, DELETE), also call
`assertSameOrigin(req)` and read the body with `readJson(req)`.

Then add a test in `tests/`, and call the route from the browser only through
`src/services/api.js`.

**Never:**
- put a secret in a `VITE_` variable or in `src/`
- build SQL or filters by joining user text into strings
- send `err.message` from an unexpected error to the browser
- check a role only in the browser

---

## 8. Settings and secrets

All listed in `.env.example`. They are set in **Vercel → Settings →
Environment Variables**, separately for Production and Preview. After changing
one, redeploy. Settings → **Integrations** in the dashboard (admin) shows which
are set, without showing their values.

## 9. Work still to do

See "Known limits" and the checklist in [../SECURITY.md](../SECURITY.md). In
short: connect Supabase, move demo data and page permissions behind `api/`
routes, switch on Microsoft sign-in, and connect the social APIs.
