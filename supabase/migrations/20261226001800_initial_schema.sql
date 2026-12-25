-- Bouldering Journal: initial database schema (ERD v1.3).
-- Apply once to a new Supabase development project (Postgres 15+).
-- Authentication is managed by Supabase; never expose the secret/service key.
begin;

-- 1. Shared lookup tables
create type public.tag_category as enum ('style', 'hold', 'other');

create table public.gyms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 120)
);
create unique index gyms_name_key on public.gyms (lower(btrim(name)));

create table public.gym_outlets (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id),
  name text not null check (length(btrim(name)) between 1 and 120),
  unique (id, gym_id)
);
create unique index gym_outlets_name_key
  on public.gym_outlets (gym_id, lower(btrim(name)));

create table public.gym_grades (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id),
  label text not null check (length(btrim(label)) between 1 and 50),
  sort_order integer not null check (sort_order >= 0),
  default_low_v numeric,
  default_high_v numeric,
  unique (id, gym_id),
  check (
    (default_low_v is null and default_high_v is null)
    or (default_low_v is not null and default_high_v is not null
      and default_low_v >= -1 and default_low_v <= default_high_v
      and default_high_v <= 30)
  )
);
create unique index gym_grades_label_key
  on public.gym_grades (gym_id, lower(btrim(label)));

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  category public.tag_category not null,
  name text not null check (length(btrim(name)) between 1 and 80)
);
create unique index tags_name_key
  on public.tags (category, lower(btrim(name)));

-- 2. User-owned records
create table public.user_grade_estimates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  gym_grade_id uuid not null references public.gym_grades(id),
  low_v numeric not null,
  high_v numeric not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, gym_grade_id),
  check (low_v >= -1 and low_v <= high_v and high_v <= 30)
);

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  gym_id uuid not null references public.gyms(id),
  outlet_id uuid,
  session_date date not null,
  duration_min integer check (duration_min > 0),
  notes text not null default '' check (length(notes) <= 10000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (outlet_id, gym_id) references public.gym_outlets(id, gym_id)
);
create index sessions_user_date_idx on public.sessions (user_id, session_date);

create table public.routes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  gym_id uuid not null references public.gyms(id),
  outlet_id uuid,
  gym_grade_id uuid,
  original_grade text not null check (length(btrim(original_grade)) between 1 and 50),
  route_label text check (length(route_label) <= 120),
  wall text check (length(wall) <= 120),
  set_date date,
  retired_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (outlet_id, gym_id) references public.gym_outlets(id, gym_id),
  foreign key (gym_grade_id, gym_id) references public.gym_grades(id, gym_id),
  check (retired_on is null or set_date is null or retired_on >= set_date)
);
create index routes_user_location_idx on public.routes (user_id, gym_id, outlet_id);

create table public.session_route_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  session_id uuid not null,
  route_id uuid not null,
  attempt_count integer check (attempt_count > 0),
  is_sent boolean not null default false,
  is_flashed boolean not null default false,
  notes text check (length(notes) <= 10000),
  beta_url text check (length(beta_url) <= 2048 and beta_url ~* '^https?://[^[:space:]]+$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, route_id),
  foreign key (session_id, user_id) references public.sessions(id, user_id) on delete cascade,
  foreign key (route_id, user_id) references public.routes(id, user_id) on delete cascade,
  check (not is_flashed or (is_sent and attempt_count is not null and attempt_count = 1))
);
create index logs_user_sent_idx on public.session_route_logs (user_id, is_sent);
create index logs_route_idx on public.session_route_logs (route_id);

create table public.route_tags (
  route_id uuid not null references public.routes(id) on delete cascade,
  tag_id uuid not null references public.tags(id),
  primary key (route_id, tag_id)
);
create index route_tags_tag_idx on public.route_tags (tag_id);

-- 3. Integrity triggers: private functions, not public API endpoints.
create schema if not exists journal_private;
revoke all on schema journal_private from public, anon, authenticated;

create function journal_private.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger touch_updated_at before update on public.sessions
for each row execute function journal_private.touch_updated_at();
create trigger touch_updated_at before update on public.routes
for each row execute function journal_private.touch_updated_at();
create trigger touch_updated_at before update on public.session_route_logs
for each row execute function journal_private.touch_updated_at();
create trigger touch_updated_at before update on public.user_grade_estimates
for each row execute function journal_private.touch_updated_at();

-- Session and route must refer to the same gym and outlet (including NULL).
-- Lock parent rows during the check so concurrent location edits cannot
-- silently produce inconsistent logs.
create function journal_private.check_log_location()
returns trigger language plpgsql set search_path = '' as $$
declare
  s public.sessions%rowtype;
  r public.routes%rowtype;
begin
  select * into s from public.sessions
    where id = new.session_id and user_id = new.user_id for share;
  if not found then
    raise exception 'Session not found or not owned by user' using errcode = '23503';
  end if;
  select * into r from public.routes
    where id = new.route_id and user_id = new.user_id for share;
  if not found then
    raise exception 'Route not found or not owned by user' using errcode = '23503';
  end if;
  if s.gym_id is distinct from r.gym_id
     or s.outlet_id is distinct from r.outlet_id then
    raise exception 'Session and route locations must match' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger check_log_location before insert or update of session_id, route_id, user_id
on public.session_route_logs for each row execute function journal_private.check_log_location();

-- A location is part of the physical route identity. To correct a location
-- on an existing session with logs, remove/relink the affected logs together
-- with the correction in a later transactional save RPC.
create function journal_private.check_session_location_edit()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (new.gym_id is distinct from old.gym_id or new.outlet_id is distinct from old.outlet_id)
    and exists (select 1 from public.session_route_logs l where l.session_id = old.id) then
    raise exception 'Relink session routes before changing session location' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger check_session_location_edit before update of gym_id, outlet_id
on public.sessions for each row execute function journal_private.check_session_location_edit();

create function journal_private.check_route_location_edit()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (new.gym_id is distinct from old.gym_id or new.outlet_id is distinct from old.outlet_id)
    and exists (select 1 from public.session_route_logs l where l.route_id = old.id) then
    raise exception 'Relink route logs before changing route location' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger check_route_location_edit before update of gym_id, outlet_id
on public.routes for each row execute function journal_private.check_route_location_edit();

revoke all on all functions in schema journal_private from public, anon, authenticated;

-- 4. Explicit API privileges and RLS (default deny for anonymous visitors).
-- Enable RLS on all public tables, including catalogue tables.
alter table public.gyms enable row level security;
alter table public.gym_outlets enable row level security;
alter table public.gym_grades enable row level security;
alter table public.tags enable row level security;
alter table public.user_grade_estimates enable row level security;
alter table public.sessions enable row level security;
alter table public.routes enable row level security;
alter table public.session_route_logs enable row level security;
alter table public.route_tags enable row level security;

revoke all on public.gyms, public.gym_outlets, public.gym_grades, public.tags,
  public.user_grade_estimates, public.sessions, public.routes,
  public.session_route_logs, public.route_tags from public, anon, authenticated;

grant select on public.gyms, public.gym_outlets, public.gym_grades, public.tags to authenticated;
grant select, insert, update, delete on public.user_grade_estimates,
  public.sessions, public.routes, public.session_route_logs, public.route_tags to authenticated;

create policy gyms_read on public.gyms for select to authenticated using (true);
create policy outlets_read on public.gym_outlets for select to authenticated using (true);
create policy grades_read on public.gym_grades for select to authenticated using (true);
create policy tags_read on public.tags for select to authenticated using (true);

create policy grade_estimates_owner on public.user_grade_estimates
  for all to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy sessions_owner on public.sessions
  for all to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy routes_owner on public.routes
  for all to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy logs_owner on public.session_route_logs
  for all to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy route_tags_owner on public.route_tags
  for all to authenticated
  using (exists (select 1 from public.routes r
    where r.id = route_tags.route_id and r.user_id = (select auth.uid())))
  with check (exists (select 1 from public.routes r
    where r.id = route_tags.route_id and r.user_id = (select auth.uid())));

-- 5. Derived log result and effective personal V grade.
-- IMPORTANT: calculate across all chronological logs BEFORE consumers filter.
-- Window frames exclude the current row; no stored repeat flag.
create view public.route_log_history with (security_invoker = true) as
with history as (
  select l.*, s.session_date, s.created_at as session_created_at,
    s.gym_id, s.outlet_id, r.original_grade, r.gym_grade_id, r.route_label, r.wall,
    coalesce(e.low_v, g.default_low_v) as low_v,
    coalesce(e.high_v, g.default_high_v) as high_v,
    count(*) over chron as prior_logs,
    count(*) filter (where l.is_sent) over chron as prior_sends
  from public.session_route_logs l
  join public.sessions s on s.id = l.session_id and s.user_id = l.user_id
  join public.routes r on r.id = l.route_id and r.user_id = l.user_id
  left join public.gym_grades g on g.id = r.gym_grade_id
  left join public.user_grade_estimates e
    on e.gym_grade_id = r.gym_grade_id and e.user_id = l.user_id
  window chron as (
    partition by l.user_id, l.route_id
    order by s.session_date, s.created_at, s.id
    rows between unbounded preceding and 1 preceding
  )
)
select history.*,
  case
    when not is_sent then 'project'
    when prior_sends > 0 then 'repeat'
    when is_flashed and attempt_count = 1 and prior_logs = 0 then 'flash'
    else 'send'
  end as derived_result,
  (is_sent and prior_sends = 0) as is_first_send
from history;

revoke all on public.route_log_history from public, anon, authenticated;
grant select on public.route_log_history to authenticated;
commit;
