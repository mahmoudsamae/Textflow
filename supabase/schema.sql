-- =============================================================================
-- TextFlow database schema
-- Run this in the Supabase SQL Editor (or via the CLI) on a fresh project.
--
-- RLS notes:
--   * Auth model: Clerk issues JWTs that Supabase trusts via the third-party
--     auth integration. The Clerk user id lives in the JWT `sub` claim, e.g.
--     `user_2nE7s8FxOi...`.
--   * Clerk ids are NOT UUIDs, so `auth.uid()` (which casts `sub` to uuid)
--     will throw `invalid input syntax for type uuid`. We use
--     `auth.jwt() ->> 'sub'` instead, which returns the raw text subject.
--   * The `service_role` key bypasses RLS automatically, so server routes
--     using SUPABASE_SERVICE_ROLE_KEY are unaffected by these policies.
-- =============================================================================

create extension if not exists "pgcrypto";

-- =============================================================================
-- TABLES
-- =============================================================================

create table public.users (
  id                      uuid primary key default gen_random_uuid(),
  clerk_id                text unique not null,
  email                   text not null,
  name                    text,
  business_name           text,
  industry                text,
  city                    text,
  owner_name              text,
  phone                   text,
  website                 text,
  description             text,
  google_business_url     text,
  logo_url                text,   -- base64 data URL or future CDN URL
  default_tone            text check (default_tone in ('formal', 'friendly', 'professional')),
  plan                    text not null default 'free'
                            check (plan in ('free', 'basic', 'pro')),
  generations_used        integer not null default 0,
  generations_limit       integer not null default 5,
  stripe_customer_id      text,
  stripe_subscription_id  text,
  stripe_price_id         text,
  subscription_status     text default 'inactive',
  subscription_ends_at    timestamptz,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

create table public.generations (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.users(id) on delete cascade,
  type         text not null
                 check (type in ('review', 'angebot', 'social', 'voice',
                                 'complaint', 'email', 'whatsapp')),
  input        jsonb not null,
  output       text not null,
  tone         text,
  is_favorite  boolean not null default false,
  rating       integer check (rating in (1, -1)),
  created_at   timestamptz not null default now()
);

create table public.business_profiles (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.users(id) on delete cascade,
  business_name text not null,
  industry      text not null,
  city          text,
  owner_name    text,
  description   text,
  is_default    boolean not null default false,
  created_at    timestamptz not null default now()
);

-- =============================================================================
-- INDEXES
-- =============================================================================

create index users_clerk_id_idx              on public.users (clerk_id);
create index generations_user_id_idx         on public.generations (user_id);
create index generations_created_at_idx      on public.generations (created_at desc);
create index business_profiles_user_id_idx   on public.business_profiles (user_id);

-- =============================================================================
-- TRIGGER: keep users.updated_at fresh
-- =============================================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger users_set_updated_at
  before update on public.users
  for each row
  execute function public.set_updated_at();

-- =============================================================================
-- ROW-LEVEL SECURITY
-- =============================================================================

alter table public.users              enable row level security;
alter table public.generations        enable row level security;
alter table public.business_profiles  enable row level security;

-- ---------- users ----------

create policy "users_select_own"
  on public.users for select
  using (clerk_id = auth.jwt() ->> 'sub');

create policy "users_insert_own"
  on public.users for insert
  with check (clerk_id = auth.jwt() ->> 'sub');

create policy "users_update_own"
  on public.users for update
  using (clerk_id = auth.jwt() ->> 'sub')
  with check (clerk_id = auth.jwt() ->> 'sub');

-- ---------- generations ----------

create policy "generations_select_own"
  on public.generations for select
  using (
    user_id in (
      select id from public.users where clerk_id = auth.jwt() ->> 'sub'
    )
  );

create policy "generations_insert_own"
  on public.generations for insert
  with check (
    user_id in (
      select id from public.users where clerk_id = auth.jwt() ->> 'sub'
    )
  );

create policy "generations_update_own"
  on public.generations for update
  using (
    user_id in (
      select id from public.users where clerk_id = auth.jwt() ->> 'sub'
    )
  )
  with check (
    user_id in (
      select id from public.users where clerk_id = auth.jwt() ->> 'sub'
    )
  );

create policy "generations_delete_own"
  on public.generations for delete
  using (
    user_id in (
      select id from public.users where clerk_id = auth.jwt() ->> 'sub'
    )
  );

-- ---------- business_profiles ----------

create policy "business_profiles_select_own"
  on public.business_profiles for select
  using (
    user_id in (
      select id from public.users where clerk_id = auth.jwt() ->> 'sub'
    )
  );

create policy "business_profiles_insert_own"
  on public.business_profiles for insert
  with check (
    user_id in (
      select id from public.users where clerk_id = auth.jwt() ->> 'sub'
    )
  );

create policy "business_profiles_update_own"
  on public.business_profiles for update
  using (
    user_id in (
      select id from public.users where clerk_id = auth.jwt() ->> 'sub'
    )
  )
  with check (
    user_id in (
      select id from public.users where clerk_id = auth.jwt() ->> 'sub'
    )
  );

create policy "business_profiles_delete_own"
  on public.business_profiles for delete
  using (
    user_id in (
      select id from public.users where clerk_id = auth.jwt() ->> 'sub'
    )
  );

-- =============================================================================
-- MIGRATIONS
-- =============================================================================
-- This file (schema.sql) describes the FULL, canonical schema and is meant for
-- a FRESH Supabase project. If you already ran it once, do not run it again —
-- subsequent runs error out with "relation already exists".
--
-- For schema upgrades on existing databases, run the matching file from
-- supabase/migrations/ instead. Each migration is idempotent and safe to
-- re-run. Current migrations:
--
--   supabase/migrations/2026_05_11_add_profile_fields.sql
--     Adds: phone, website, description, google_business_url, logo_url,
--           default_tone (with check constraint).
-- =============================================================================
