-- Email builder: shared image library. Lives in the same Supabase project as tuesday (ref actcnjaalhiweabhtsgh).
-- Run once: SQL Editor > New query > paste > Run. Safe to run again.
-- Only links are stored (the pictures stay in NGP / Switchboard). Anyone can read the links;
-- only goodmancampaigns.com Google accounts can add, edit or remove them. Does not touch tuesday's tables.

create table if not exists public.email_images (
  id         uuid        primary key default gen_random_uuid(),
  client_id  text        not null check (length(client_id) between 1 and 60),
  url        text        not null check (url ~* '^https://[^[:space:]]+$' and length(url) <= 2000),
  alt        text        not null default '' check (length(alt) <= 500),
  added_by   text        default (auth.jwt() ->> 'email'),
  created_at timestamptz not null default now(),
  unique (client_id, url)
);

alter table public.email_images enable row level security;

-- Column-level grants: who added a picture is never readable through the API, and cannot be faked.
revoke all on public.email_images from anon, authenticated;
grant select (id, client_id, url, alt, created_at) on public.email_images to anon, authenticated;
grant insert (client_id, url, alt) on public.email_images to authenticated;
grant update (alt) on public.email_images to authenticated;
grant delete on public.email_images to authenticated;

drop policy if exists email_images_read   on public.email_images;
drop policy if exists email_images_insert on public.email_images;
drop policy if exists email_images_update on public.email_images;
drop policy if exists email_images_delete on public.email_images;

create policy email_images_read on public.email_images for select to anon, authenticated using (true);
create policy email_images_insert on public.email_images for insert to authenticated
  with check (lower(auth.jwt() ->> 'email') like '%@goodmancampaigns.com' and auth.jwt() -> 'app_metadata' ->> 'provider' = 'google');
create policy email_images_update on public.email_images for update to authenticated
  using      (lower(auth.jwt() ->> 'email') like '%@goodmancampaigns.com' and auth.jwt() -> 'app_metadata' ->> 'provider' = 'google')
  with check (lower(auth.jwt() ->> 'email') like '%@goodmancampaigns.com' and auth.jwt() -> 'app_metadata' ->> 'provider' = 'google');
create policy email_images_delete on public.email_images for delete to authenticated
  using      (lower(auth.jwt() ->> 'email') like '%@goodmancampaigns.com' and auth.jwt() -> 'app_metadata' ->> 'provider' = 'google');
