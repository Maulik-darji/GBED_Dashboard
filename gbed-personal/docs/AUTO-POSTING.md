# GBED Personal: testing automatic posting

A copy of the GBED Dashboard that posts **for real** to **your own** social
accounts, so you can prove the posting works before the company uses it.
Everything from the company dashboard is here; the additions are:

| What | Where |
| --- | --- |
| **Auto-post (live)** page: write, approve, schedule and publish | sidebar → AI Center, `/personal/publisher` |
| AI writing with Claude (one version per platform) | Auto-post and AI Poster |
| Sign-in with email + password (Supabase) | sign-in page |
| Publishers for LinkedIn, Facebook Page, Instagram, X, YouTube | `api/_lib/publishers/` |
| Posting queue, approvals, scheduler, history | `api/_lib/queue.js` |

It runs next to the company copy and never touches it: its own folder, its own
port (5174), its own cookie and browser storage, its own `.env.local`.

---

## 1. Start it

```bash
cd gbed-personal
npm ci
npm run dev        # http://localhost:5174/personal/
```

`.env.local` already exists on this Mac with a session secret and you as the
owner. Until Supabase is connected you sign in with the local password written
in a comment at the top of `GBED_USERS` in `.env.local`.

## 2. Switch sign-in to Supabase (email + password)

1. supabase.com → New project (free plan is fine).
2. Project Settings → API → copy **Project URL** and **anon key** into
   `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
3. Authentication → URL Configuration → Redirect URLs: add
   `http://localhost:5174/personal/login`.
4. Restart `npm run dev`, click **Create an account** with your email (the one
   in `GBED_USERS`) and a password, open the confirmation email, sign in.

Anyone else who signs up waits for you in Settings → Users.

## 3. Connect your accounts

Fill these in `.env.local`, restart, then press **Check** next to each platform
on the Auto-post page. Check only reads your account name; it posts nothing.
Full steps are at the top of each publisher file.

| Platform | Settings | Where to get them | Notes |
| --- | --- | --- | --- |
| LinkedIn (your profile) | `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`, then **Connect LinkedIn** (or `LINKEDIN_ACCESS_TOKEN` by hand) | LinkedIn developer app with "Share on LinkedIn" + "Sign In with LinkedIn using OpenID Connect"; Auth tab → redirect URL `http://localhost:5174/personal/api/social/linkedin/callback` | Free, no review. Token lasts 60 days: the page counts down and warns a week before. Text, link or image. `LINKEDIN_VISIBILITY=CONNECTIONS` for connections only. |
| Facebook Page | `META_PAGE_ID`, `META_PAGE_ACCESS_TOKEN` | Meta app → Graph API Explorer → `me/accounts` | App can stay in Development mode. Text, link, image or video. |
| Instagram | `IG_USER_ID` (+ the Page token above) | Business/Creator account linked to the Page; `<page>?fields=instagram_business_account` | Needs an image or video **link**; no text-only posts. |
| X | `X_API_KEY`, `X_API_SECRET`, `X_ACCESS_TOKEN`, `X_ACCESS_TOKEN_SECRET` | developer.x.com, app set to **Read and write** before making the access token | Paid: about $0.015 a post, $0.20 with a link. Text + link only here. |
| YouTube | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `YOUTUBE_REFRESH_TOKEN` | Google Cloud OAuth client + OAuth Playground (`youtube.upload`, `youtube.readonly`) | Needs a video link. Uploads as private by default. About 6 uploads a day. |
| AI writing | `ANTHROPIC_API_KEY` | console.anthropic.com → API keys | Optional; without it a template is used. |

Images and videos must be **public https links** (a file on this Mac will not
work: Instagram and Facebook download it themselves).

## 4. How a post goes out

```
Create ──▶ Draft ──Send for approval──▶ Waiting ──Approve──▶ Scheduled ──(time comes)──▶ Posting ──▶ Posted
                                            └──Send back (with a reason)──▶ Draft             ├──▶ Partly posted
                                                                                               └──▶ Failed ──Retry──┘
```

- **Test run only** (on by default): checks each account and stores exactly
  what would be sent. Nothing is posted. **Post for real** sends it afterwards.
  `PUBLISH_DRY_RUN=true` in `.env.local` forces test runs for everything.
- **Schedule**: the scheduler runs every 30 seconds inside `npm run dev`, even
  with the browser closed. The Mac must be awake and `npm run dev` running.
  **Run scheduler now** on the page triggers it at once.
- **Never twice**: a post is marked "posting" before any platform is called; a
  retry only sends to the platforms that failed; a run that was interrupted is
  marked failed for you to check, never retried on its own.
- Every post keeps its history (who wrote, sent, approved, when it went out)
  and a link to the live post on each platform.

## 5. Showing it to the team

1. Turn on **Test run only**, create a post for every connected platform and
   press **Test now**: each platform shows the account it would post to and the
   exact request.
2. Create a post, **Send for approval**, approve it with a time two minutes
   ahead, and close the browser. Open it again after the time: it is under
   **Posted** with links to the live posts.
3. Open **Details** on a post to show the full trail.

## 6. Where things are saved

| What | Without Supabase service key | With `SUPABASE_SERVICE_ROLE_KEY` |
| --- | --- | --- |
| Posting queue | `.data/personal-posts.json` | `app_settings` row `personal_posts` |
| Accounts waiting for approval | `.data/accounts.json` | `team_members` table |
| LinkedIn connection (token encrypted with `SESSION_SECRET`) | `.data/linkedin-connection.json` | `app_settings` row `linkedin_connection` |

`.data/` and `.env.local` are git-ignored. Tokens are only ever in
`.env.local` or the encrypted LinkedIn connection; the browser and the saved
posts never contain them. Changing `SESSION_SECRET` means connecting LinkedIn
again.

## 7. Not done yet

- Image and video upload from this Mac (today: public links only). Supabase
  Storage could host them.
- Images on X; videos on LinkedIn.
- Running on Vercel with a cron (the route `GET /api/social/run-due` with
  `CRON_SECRET` is ready, but the page paths and `vercel.json` still need
  setting up for `/personal`).
