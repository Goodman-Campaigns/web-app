-- Email builder: templates staff save from the "New template" page. Same Supabase project as the image library
-- and tuesday (ref actcnjaalhiweabhtsgh). Run once: SQL Editor > New query > paste > Run. Safe to run again.
-- Only goodmancampaigns.com Google accounts can read, add, edit or remove them. Does not touch other tables.

create table if not exists public.email_templates (
  id          uuid        primary key default gen_random_uuid(),
  client_id   text        not null check (client_id ~ '^[a-z0-9_-]{1,60}$'),
  client_name text        not null check (length(client_name) between 1 and 120),
  platform    text        not null check (platform in ('sb', 'ngp')),
  name        text        not null check (length(name) between 1 and 60),
  fundraising boolean     not null default true,
  form        jsonb       not null,
  config      jsonb       not null,
  html        text        not null check (length(html) between 1 and 400000),
  added_by    text        default (auth.jwt() ->> 'email'),
  updated_at  timestamptz not null default now(),
  unique (client_id, name)
);

alter table public.email_templates enable row level security;

-- Column-level grants: who saved a template is never readable through the API, and cannot be faked.
revoke all on public.email_templates from anon, authenticated;
grant select (id, client_id, client_name, platform, name, fundraising, form, config, html, updated_at) on public.email_templates to authenticated;
grant insert (client_id, client_name, platform, name, fundraising, form, config, html, updated_at) on public.email_templates to authenticated;
grant update (client_id, client_name, platform, name, fundraising, form, config, html, updated_at) on public.email_templates to authenticated;
grant delete on public.email_templates to authenticated;

drop policy if exists email_templates_read   on public.email_templates;
drop policy if exists email_templates_insert on public.email_templates;
drop policy if exists email_templates_update on public.email_templates;
drop policy if exists email_templates_delete on public.email_templates;

create policy email_templates_read on public.email_templates for select to authenticated
  using (lower(auth.jwt() ->> 'email') like '%@goodmancampaigns.com' and auth.jwt() -> 'app_metadata' ->> 'provider' = 'google');
create policy email_templates_insert on public.email_templates for insert to authenticated
  with check (lower(auth.jwt() ->> 'email') like '%@goodmancampaigns.com' and auth.jwt() -> 'app_metadata' ->> 'provider' = 'google');
create policy email_templates_update on public.email_templates for update to authenticated
  using      (lower(auth.jwt() ->> 'email') like '%@goodmancampaigns.com' and auth.jwt() -> 'app_metadata' ->> 'provider' = 'google')
  with check (lower(auth.jwt() ->> 'email') like '%@goodmancampaigns.com' and auth.jwt() -> 'app_metadata' ->> 'provider' = 'google');
create policy email_templates_delete on public.email_templates for delete to authenticated
  using      (lower(auth.jwt() ->> 'email') like '%@goodmancampaigns.com' and auth.jwt() -> 'app_metadata' ->> 'provider' = 'google');
