-- Limit authenticated write-capable PostgREST requests before endpoint execution.
-- Fixed UTC windows: 30 per minute and 300 per hour, per authenticated account.
-- Counters commit with the request. Failed/rolled-back requests are not counted.
-- GET/HEAD, read-only RPCs, Auth, Storage and Realtime are outside this budget.
begin;

-- Do not silently replace another project's pre-request hook.
do $$
begin
  if exists (
    select 1 from pg_catalog.pg_db_role_setting s
    join pg_catalog.pg_roles r on r.oid = s.setrole
    cross join lateral unnest(s.setconfig) c(setting)
    where r.rolname = 'authenticator'
      and c.setting like 'pgrst.db_pre_request=%'
      and c.setting <> 'pgrst.db_pre_request=journal_api_guard.check_write_budget'
  ) then
    raise exception 'A different PostgREST pre-request hook already exists; review before proceeding';
  end if;
end;
$$;

-- One bounded row per account, automatically removed on account deletion.
create table journal_private.api_write_budget (
  user_id uuid primary key references auth.users(id) on delete cascade,
  minute_bucket timestamptz not null,
  minute_count integer not null check (minute_count between 1 and 30),
  hour_bucket timestamptz not null,
  hour_count integer not null check (hour_count between 1 and 300)
);
alter table journal_private.api_write_budget enable row level security;
revoke all on journal_private.api_write_budget from public, anon, authenticated, service_role;

-- Separate hook-only schema: keep it OUT of the Data API exposed schemas.
-- No table access or CREATE privileges are granted to API roles.
create schema journal_api_guard;
revoke all on schema journal_api_guard from public, anon, authenticated, service_role;
grant usage on schema journal_api_guard to anon, authenticated, service_role, authenticator;

create function journal_api_guard.check_write_budget()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  req_method text := current_setting('request.method', true);
  caller_role text := current_setting('role', true);
  caller_id uuid;
  at_time timestamptz;
  minute_start timestamptz;
  hour_start timestamptz;
  accepted integer;
begin
  -- Read-only transactions cannot write. POST to a STABLE RPC (journal reads)
  -- is also read-only in PostgREST; preserve this legitimate path.
  if req_method is null or req_method not in ('POST','PUT','PATCH','DELETE')
     or current_setting('transaction_read_only') = 'on' then
    return;
  end if;

  -- RLS and grants remain the authority for signed-out and service-role access.
  -- Only actual authenticated account requests consume this account budget.
  if caller_role is distinct from 'authenticated' then
    return;
  end if;
  caller_id := auth.uid();
  if caller_id is null then
    raise sqlstate 'PT401' using message = 'Authentication required';
  end if;

  at_time := clock_timestamp();
  minute_start := date_trunc('minute', at_time, 'UTC');
  hour_start := date_trunc('hour', at_time, 'UTC');

  -- PostgreSQL takes a row lock on conflict. The WHERE is rechecked on the
  -- current row, so simultaneous requests cannot both take the last slot.
  -- Never move a bucket backwards if a request waited across a boundary.
  insert into journal_private.api_write_budget as budget
    (user_id, minute_bucket, minute_count, hour_bucket, hour_count)
  values (caller_id, minute_start, 1, hour_start, 1)
  on conflict (user_id) do update
    set minute_count = case when excluded.minute_bucket > budget.minute_bucket
                            then 1 else budget.minute_count + 1 end,
        minute_bucket = greatest(budget.minute_bucket, excluded.minute_bucket),
        hour_count = case when excluded.hour_bucket > budget.hour_bucket
                          then 1 else budget.hour_count + 1 end,
        hour_bucket = greatest(budget.hour_bucket, excluded.hour_bucket)
  where (excluded.minute_bucket > budget.minute_bucket or budget.minute_count < 30)
    and (excluded.hour_bucket > budget.hour_bucket or budget.hour_count < 300)
  returning 1 into accepted;

  if accepted is null then
    raise sqlstate 'PT429' using
      message = 'Journal write rate limit reached. Please wait before saving again.',
      hint = 'Try again after the current minute or hour resets.';
  end if;
end;
$$;
revoke all on function journal_api_guard.check_write_budget() from public, anon, authenticated, service_role, authenticator;
grant execute on function journal_api_guard.check_write_budget() to anon, authenticated, service_role, authenticator;

alter role authenticator set pgrst.db_pre_request = 'journal_api_guard.check_write_budget';
notify pgrst, 'reload config';
notify pgrst, 'reload schema';
commit;
