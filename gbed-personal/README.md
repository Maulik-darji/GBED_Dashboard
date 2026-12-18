# GBED Personal · posting test copy

A personal copy of the GBED Dashboard (`../gbed-dashboard`) for testing **real**
automatic posting to your own LinkedIn, Facebook Page, Instagram, X and YouTube
accounts, with AI-written drafts, approvals and a scheduler. Served at
`/personal/`. **Setup and how it works: [docs/AUTO-POSTING.md](docs/AUTO-POSTING.md).**

## Run it locally

```bash
npm ci
cp .env.example .env.local   # then fill in SESSION_SECRET and GBED_USERS
npm run dev                  # http://localhost:5174/personal/ — the api/ routes and the scheduler run inside the dev server
```

`npm run new-secret` prints a value for `SESSION_SECRET`.
`npm run hash-password -- 'your password'` makes the local sign-in hash for `GBED_USERS` (only until Supabase is connected).

## Test and check

```bash
npm test         # automated tests (~1 s)
npm run check    # lint + tests + build + scan the build for secrets (same as CI)
```

**New to this code? Start with [docs/HANDOVER.md](docs/HANDOVER.md)**: architecture,
debugging with request IDs and logs, tests, and how to add a route.

## Deploy (Vercel)

1. Import the repository in Vercel with **Root Directory** = `gbed-dashboard`.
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
