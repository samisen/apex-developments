-- ============================================================================
-- Apex Developments — Supabase schema for the admin panel and analytics.
--
-- Not applied anywhere yet. The site runs on LocalContentStore and
-- LocalAnalyticsStore (this browser's IndexedDB) until a Supabase project
-- exists; then SupabaseContentStore / SupabaseAnalyticsStore implement the
-- same two abstract classes against these tables, and the providers in
-- src/app/app.config.ts switch over. An export taken from the panel today
-- imports straight into `cms_document` and the `cms-media` bucket.
-- ============================================================================

-- ------------------------------------------------------------------ admins --
-- Who may edit. Sign-in is Supabase Auth; a row here is what makes a user an
-- admin, and the policies below check it.
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
create policy "admins read themselves" on public.admins
  for select using (auth.uid() = user_id);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- --------------------------------------------------------------- content ---
-- One row holds the whole change document (CmsDocument in
-- src/app/core/cms/cms.types.ts): edited phrases, edited lists, replaced
-- media, brand. It is small, it is read once at start-up by every visitor,
-- and keeping it whole means a save is one atomic write.
create table if not exists public.cms_document (
  id text primary key default 'live',
  document jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id)
);
alter table public.cms_document enable row level security;
create policy "everyone reads the live content" on public.cms_document
  for select using (true);
create policy "admins write content" on public.cms_document
  for all using (public.is_admin()) with check (public.is_admin());

-- Every save is also kept, so a bad edit can be rolled back.
create table if not exists public.cms_history (
  id bigint generated always as identity primary key,
  document jsonb not null,
  saved_at timestamptz not null default now(),
  saved_by uuid references auth.users (id)
);
alter table public.cms_history enable row level security;
create policy "admins read history" on public.cms_history
  for select using (public.is_admin());

create or replace function public.cms_keep_history() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.cms_history (document, saved_by) values (new.document, auth.uid());
  return new;
end;
$$;
drop trigger if exists cms_keep_history on public.cms_document;
create trigger cms_keep_history after insert or update on public.cms_document
  for each row execute function public.cms_keep_history();

-- Uploads go to a public bucket; the document refers to them by URL.
insert into storage.buckets (id, name, public)
values ('cms-media', 'cms-media', true)
on conflict (id) do nothing;
create policy "everyone reads media" on storage.objects
  for select using (bucket_id = 'cms-media');
create policy "admins upload media" on storage.objects
  for insert with check (bucket_id = 'cms-media' and public.is_admin());
create policy "admins delete media" on storage.objects
  for delete using (bucket_id = 'cms-media' and public.is_admin());

-- ------------------------------------------------------------- analytics ---
-- One row per event (AnalyticsEvent in src/app/core/analytics/analytics.types.ts).
-- Visitors may insert and nothing else; only admins read.
create table if not exists public.analytics_events (
  id text primary key,
  t timestamptz not null,
  type text not null check (type in (
    'session_start', 'page_view', 'page_leave', 'section_view',
    'click', 'cta', 'project_view', 'configurator'
  )),
  vid text not null,
  sid text not null,
  path text not null,
  data jsonb,
  -- filled server-side from the request, which beats guessing from the time zone
  country text,
  received_at timestamptz not null default now()
);
create index if not exists analytics_events_t on public.analytics_events (t);
create index if not exists analytics_events_sid on public.analytics_events (sid);
create index if not exists analytics_events_path_type on public.analytics_events (path, type);

alter table public.analytics_events enable row level security;
create policy "anyone records events" on public.analytics_events
  for insert with check (
    length(path) < 300 and t > now() - interval '1 day' and t < now() + interval '5 minutes'
  );
create policy "admins read events" on public.analytics_events
  for select using (public.is_admin());

-- Daily totals, so the dashboard's chart does not have to pull every row.
create or replace view public.analytics_daily with (security_invoker = true) as
select
  date_trunc('day', t) as day,
  count(*) filter (where type = 'page_view') as pageviews,
  count(distinct sid) filter (where type = 'page_view') as sessions,
  count(distinct vid) filter (where type = 'page_view') as visitors
from public.analytics_events
group by 1;

-- Per-page engagement: views, average engaged time and scroll depth.
create or replace view public.analytics_pages with (security_invoker = true) as
select
  path,
  date_trunc('day', t) as day,
  count(*) filter (where type = 'page_view') as views,
  avg((data ->> 'activeMs')::numeric) filter (where type = 'page_leave') as avg_active_ms,
  avg((data ->> 'scrollPct')::numeric) filter (where type = 'page_leave') as avg_scroll_pct
from public.analytics_events
group by 1, 2;
