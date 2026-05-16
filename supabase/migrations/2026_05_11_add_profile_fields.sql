-- =============================================================================
-- Migration: extra profile fields for the Einstellungen / Settings page
-- Date:      2026-05-11
--
-- Adds optional profile columns to public.users:
--   phone, website, description, google_business_url, logo_url, default_tone
--
-- This script is fully idempotent and SAFE to run multiple times on an
-- existing database. It will not touch existing data and will not error if
-- the columns or the check constraint are already present.
--
-- HOW TO RUN:
--   1. Open the Supabase dashboard → SQL Editor.
--   2. Paste the entire contents of this file.
--   3. Click "Run".
--
-- You do NOT need to run schema.sql again on an existing project.
-- =============================================================================

-- ---------- Columns -----------------------------------------------------------

alter table public.users add column if not exists phone               text;
alter table public.users add column if not exists website             text;
alter table public.users add column if not exists description         text;
alter table public.users add column if not exists google_business_url text;
alter table public.users add column if not exists logo_url            text;   -- base64 data URL or future CDN URL
alter table public.users add column if not exists default_tone        text;

-- ---------- Check constraint for default_tone --------------------------------
--
-- Wrapped in a DO block so re-running the script doesn't fail with
-- "constraint already exists".

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'users_default_tone_check'
  ) then
    alter table public.users
      add constraint users_default_tone_check
      check (
        default_tone is null
        or default_tone in ('formal', 'friendly', 'professional')
      );
  end if;
end
$$;

-- =============================================================================
-- Verification (optional): uncomment to confirm the columns exist.
-- =============================================================================

-- select column_name, data_type
-- from information_schema.columns
-- where table_schema = 'public'
--   and table_name = 'users'
--   and column_name in (
--     'phone', 'website', 'description', 'google_business_url',
--     'logo_url', 'default_tone'
--   )
-- order by column_name;
