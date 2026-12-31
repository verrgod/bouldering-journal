-- Public beta: reduce database privileges and cap stored journal records.
-- Apply after the existing seven migrations. No existing user data is deleted.
begin;

-- Retain RLS (including the security-invoker view and RPCs).
-- Reassert the existing API boundary, then narrow unnecessary UPDATE rights.
revoke all on public.gyms, public.gym_outlets, public.gym_grades, public.tags,
  public.user_grade_estimates, public.sessions, public.routes,
  public.session_route_logs, public.route_tags, public.route_log_history
  from public, anon;

revoke all on public.gyms, public.gym_outlets, public.gym_grades, public.tags,
  public.route_log_history from authenticated;
grant select on public.gyms, public.gym_outlets, public.gym_grades,
  public.tags, public.route_log_history to authenticated;

revoke update on public.sessions, public.routes, public.session_route_logs,
  public.route_tags, public.user_grade_estimates from authenticated;
-- The current save RPC updates these specific fields; IDs, owner and timestamps
-- no longer have direct UPDATE grants. Logs/tags are replaced transactionally.
grant update (gym_id, outlet_id, session_date, duration_min, notes)
  on public.sessions to authenticated;
grant update (gym_id, outlet_id, gym_grade_id, original_grade, route_label,
  wall, set_date, retired_on) on public.routes to authenticated;
grant update (low_v, high_v) on public.user_grade_estimates to authenticated;
revoke all on function public.save_journal_session(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.get_journal_sessions(uuid) from public, anon, authenticated;
grant execute on function public.save_journal_session(uuid, jsonb) to authenticated;
grant execute on function public.get_journal_sessions(uuid) to authenticated;

-- Existing notes/URL/grade constraints remain unchanged.
-- Bound unusually large numeric inputs at the table, not just the frontend.
alter table public.sessions add constraint sessions_duration_beta_limit
  check (duration_min is null or duration_min <= 1440);
alter table public.session_route_logs add constraint logs_attempt_beta_limit
  check (attempt_count is null or attempt_count <= 10000);

-- Counters are in the existing non-exposed schema, inaccessible to browsers.
-- This serializes concurrent additions per account/table without a COUNT scan
-- on every insert. Transaction rollback also rolls back counter changes.
create table journal_private.account_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in ('sessions', 'routes', 'session_route_logs')),
  used integer not null check (used >= 0),
  primary key (user_id, category)
);
revoke all on journal_private.account_usage from public, anon, authenticated;
revoke all on schema journal_private from public, anon, authenticated;

-- Migration seed must reflect all existing records, even if a historical
-- account already exceeds a beta cap. Existing history is not truncated.
lock table public.sessions, public.routes, public.session_route_logs in share row exclusive mode;
insert into journal_private.account_usage(user_id, category, used)
select user_id, 'sessions', count(*)::integer from public.sessions group by user_id
union all
select user_id, 'routes', count(*)::integer from public.routes group by user_id
union all
select user_id, 'session_route_logs', count(*)::integer from public.session_route_logs group by user_id;

-- Only this trigger needs definer rights to maintain private counters.
-- Its arguments are controlled by PostgreSQL's trigger context, not API input.
create function journal_private.enforce_journal_quota()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_limit integer;
  v_count integer;
begin
  if tg_table_schema <> 'public' then
    raise exception 'Unexpected quota trigger';
  end if;
  case tg_table_name
    when 'sessions' then v_limit := 1000;
    when 'routes' then v_limit := 10000;
    when 'session_route_logs' then v_limit := 10000;
    else raise exception 'Unexpected quota trigger table';
  end case;

  if tg_op = 'DELETE' then
    -- Account deletion can cascade to the counter first; absence is OK.
    update journal_private.account_usage
      set used = greatest(used - 1, 0)
      where user_id = old.user_id and category = tg_table_name;
    return old;
  end if;

  -- Only actual INSERTs reach this AFTER trigger (not ON CONFLICT updates).
  insert into journal_private.account_usage as usage (user_id, category, used)
    values (new.user_id, tg_table_name, 1)
    on conflict (user_id, category) do update set used = usage.used + 1
    where usage.used < v_limit
    returning used into v_count;
  if not found then
    raise exception 'Beta journal limit reached (% % per account)', v_limit, tg_table_name
      using errcode = '23514';
  end if;

  -- The per-account log counter holds the transaction lock, so concurrent
  -- writers are serialized before checking a session's actual log count.
  if tg_table_name = 'session_route_logs' then
    if (select count(*) from public.session_route_logs
        where session_id = new.session_id and user_id = new.user_id) > 200 then
      raise exception 'At most 200 routes may be logged in one session'
        using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function journal_private.enforce_journal_quota() from public, anon, authenticated;

-- Protect counter invariants even if future API grants are widened.
-- The current save flow already replaces logs rather than moving them.
create function journal_private.prevent_quota_owner_change()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.user_id is distinct from old.user_id then
    raise exception 'Journal record owner cannot change' using errcode = '23514';
  end if;
  if tg_table_name = 'session_route_logs' then
    if new.session_id is distinct from old.session_id then
      raise exception 'Relink route logs using a new record' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function journal_private.prevent_quota_owner_change() from public, anon, authenticated;

create trigger journal_quota after insert or delete on public.sessions
  for each row execute function journal_private.enforce_journal_quota();
create trigger journal_quota after insert or delete on public.routes
  for each row execute function journal_private.enforce_journal_quota();
create trigger journal_quota after insert or delete on public.session_route_logs
  for each row execute function journal_private.enforce_journal_quota();
create trigger quota_owner_immutable before update of user_id on public.sessions
  for each row execute function journal_private.prevent_quota_owner_change();
create trigger quota_owner_immutable before update of user_id on public.routes
  for each row execute function journal_private.prevent_quota_owner_change();
create trigger quota_owner_immutable before update of user_id, session_id on public.session_route_logs
  for each row execute function journal_private.prevent_quota_owner_change();
commit;
