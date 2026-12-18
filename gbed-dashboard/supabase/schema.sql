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
  created_at  timestamptz not null default now()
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

-- Also stop the anon and authenticated roles from touching these tables at all
revoke all on public.team_members, public.posts, public.audit_log from anon, authenticated;
