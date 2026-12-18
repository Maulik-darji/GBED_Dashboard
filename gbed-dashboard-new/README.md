# GBED Dashboard · Patel Infrastructure

Audit automation and social media management for the Patel group.
React 19 + Vite front end, Node serverless functions in `api/`, hosted on Vercel.

## Run it locally

```bash
npm ci
cp .env.example .env.local   # then fill in SESSION_SECRET and GBED_USERS
npm run dev                  # http://localhost:5173 — the api/ routes run inside the dev server
```

`npm run new-secret` prints a value for `SESSION_SECRET`.
`npm run hash-code` makes a new 6-digit sign-in code and the hash to put in `GBED_USERS`.

## Test and check

```bash
npm test         # automated tests (~1 s)
npm run check    # lint + tests + build + scan the build for secrets (same as CI)
```

**New to this code? Start with [docs/HANDOVER.md](docs/HANDOVER.md)**: architecture,
debugging with request IDs and logs, tests, and how to add a route.

## Deploy (Vercel)

1. Import the repository in Vercel with **Root Directory** = `gbed-dashboard-new`.
2. Add every variable from `.env.example` under **Settings → Environment Variables**
   (at minimum `SESSION_SECRET`, `GBED_USERS`, `APP_ORIGIN`).
3. Deploy. Security headers, caching and routing come from `vercel.json`.

GitHub Pages cannot run the `api/` functions, so sign-in does not work there;
its workflow is now a manual, static preview only.

## Where things go

| What | Where |
| --- | --- |
| Secrets, API keys, DB keys | Vercel environment variables only (see `.env.example`). Never `VITE_` variables, never the code. |
| Server code (auth, integrations, DB) | `api/` — `api/_lib` holds helpers and is never served |
| Database schema (Supabase) | `supabase/schema.sql` |
| Microsoft Entra ID setup steps | top of `api/_lib/entra.js` |
| Connection status for admins | Settings → Integrations |

See [SECURITY.md](SECURITY.md) for the security model and [docs/HANDOVER.md](docs/HANDOVER.md) for the handover guide.
