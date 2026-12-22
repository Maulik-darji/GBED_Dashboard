-- GBED Dashboard — starter database schema (PLACEHOLDER).
-- Run in Supabase → SQL Editor once the Pro plan is active.
--
-- Security model:
--   * Row Level Security is ON for every table, with NO policies for the
--     public "anon" role, so the anon key alone can read or write nothing.
--   * The dashboard's server (api/) uses the service-role key after checking
--     the signed-in user and their role. The browser never talks to the DB.

create table if not exists public.team_members (
  id          bigint generated always as identity primary key,
  email       text not null unique check (email = lower(email)),
  name        text not null,
  role        text not null check (role in ('admin', 'team')),
  department  text,
  active      boolean not null default true,
  -- Accounts added by an admin, and Microsoft access requests (api/_lib/accounts.js)
  status      text not null default 'pending' check (status in ('pending', 'active', 'denied')),
  code_hash   text,
  via         text not null default 'code' check (via in ('code', 'microsoft')),
  -- Temporary password from IT: must choose their own at first sign-in (api/_lib/passwordAuth.js)
  must_change          boolean not null default false,
  temp_expires_at      timestamptz,
  password_changed_at  timestamptz,
  decided_at  timestamptz,
  decided_by  text,
  created_at  timestamptz not null default now()
);

-- Already made the table before temporary passwords existed? Add the columns:
alter table public.team_members add column if not exists must_change boolean not null default false;
alter table public.team_members add column if not exists temp_expires_at timestamptz;
alter table public.team_members add column if not exists password_changed_at timestamptz;

-- Page access rules (api/_lib/access.js): one row, key 'access'
create table if not exists public.app_settings (
  key         text primary key,
  value       jsonb not null,
  updated_at  timestamptz not null default now()
);

create table if not exists public.posts (
  id            uuid primary key default gen_random_uuid(),
  company_id    text not null,
  platform      text not null check (platform in ('linkedin', 'instagram', 'facebook', 'youtube', 'x')),
  status        text not null default 'draft' check (status in ('draft', 'pending', 'approved', 'scheduled', 'published', 'rejected')),
  caption       text not null default '' check (char_length(caption) <= 5000),
  scheduled_at  timestamptz,
  author_email  text references public.team_members(email),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- AI Poster chat history (api/_lib/chatStore.js). One row per chat; each person
-- sees only their own. A chat is deleted 30 days after it was last used: the
-- server removes old ones whenever chats are loaded, and the optional job at the
-- end of this file does it every night too.
create table if not exists public.poster_chats (
  owner_email text not null check (owner_email = lower(owner_email)),
  id          text not null check (char_length(id) <= 64),
  title       text not null default '',
  company     text not null default '',
  chat        jsonb not null,
  options     jsonb not null default '{}'::jsonb,
  at          timestamptz not null default now(), -- when something was last said or written
  updated_at  timestamptz not null default now(), -- when it was last saved: the 30 days count from here
  primary key (owner_email, id)
);
create index if not exists poster_chats_updated_at on public.poster_chats (updated_at);

create table if not exists public.audit_log (
  id          bigint generated always as identity primary key,
  actor_email text,
  action      text not null,
  target      text,
  ip_hash     text,
  at          timestamptz not null default now()
);

alter table public.team_members enable row level security;
alter table public.posts        enable row level security;
alter table public.audit_log    enable row level security;
alter table public.app_settings enable row level security;
alter table public.poster_chats enable row level security;

-- Also stop the anon and authenticated roles from touching these tables at all
revoke all on public.team_members, public.posts, public.audit_log, public.app_settings, public.poster_chats from anon, authenticated;

-- Let the dashboard's server key (service_role / sb_secret_…) use them. Newer
-- Supabase projects don't grant this by default ("permission denied for table").
grant select, insert, update, delete on public.team_members, public.posts, public.audit_log, public.app_settings, public.poster_chats to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Optional: also delete chats older than 30 days every night at 03:00 UTC, even
-- when nobody opens AI Poster. Needs the pg_cron extension (Supabase → Database
-- → Extensions → pg_cron). Run once:
--   select cron.schedule('poster-chats-30-days', '0 3 * * *',
--     $$delete from public.poster_chats where updated_at < now() - interval '30 days'$$);
