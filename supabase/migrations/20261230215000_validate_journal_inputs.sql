-- Public beta phase 1b: typed input and storage boundaries.
-- Apply AFTER 20261228150500_harden_journal.sql. No row rewrites or deletes.
-- Deliberately preserve apostrophes, Unicode and SQL-looking text as data.
begin;

-- Table checks matter even when a client bypasses the save RPC.
-- No silent coercion or truncation. Existing rows are validated when applied.
alter table public.sessions add constraint sessions_calendar_date_check
  check (session_date between date '1900-01-01' and date '9999-12-31');
alter table public.routes add constraint routes_raw_grade_length_check
  check (length(original_grade) <= 50);
alter table public.routes add constraint routes_calendar_dates_check
  check ((set_date is null or set_date between date '1900-01-01' and date '9999-12-31')
     and (retired_on is null or retired_on between date '1900-01-01' and date '9999-12-31'));
alter table public.session_route_logs add constraint logs_position_beta_limit
  check (position <= 199);
alter table public.session_route_logs add constraint logs_beta_url_authority_check
  check (beta_url is null or (
    beta_url ~* '^https?://[^/?#@[:space:][:cntrl:]]+([/?#].*)?$'
    and beta_url !~ '[[:space:][:cntrl:]<>]'
    and strpos(beta_url, chr(92)) = 0
  ));

-- Only the columns used by the app are insertable. The log RPC explicitly
-- preserves created_at on edits, so retain that one timestamp grant.
revoke insert on public.sessions, public.routes, public.user_grade_estimates,
  public.session_route_logs from authenticated;
grant insert (id,user_id,gym_id,outlet_id,session_date,duration_min,notes)
  on public.sessions to authenticated;
grant insert (id,user_id,gym_id,outlet_id,gym_grade_id,original_grade,route_label,wall,set_date,retired_on)
  on public.routes to authenticated;
grant insert (id,user_id,gym_grade_id,low_v,high_v)
  on public.user_grade_estimates to authenticated;
grant insert (id,user_id,session_id,route_id,attempt_count,is_sent,is_flashed,notes,beta_url,position,created_at)
  on public.session_route_logs to authenticated;

-- The one client-controlled timestamp is only used for history display/order.
alter table public.session_route_logs add constraint logs_created_at_finite_check
  check (isfinite(created_at) and created_at >= timestamptz '1900-01-01 00:00:00+00'
    and created_at < timestamptz '10000-01-01 00:00:00+00');

create or replace function public.save_journal_session(p_expected_user uuid, p_session jsonb)
returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
  v_gym uuid;
  v_outlet uuid;
  v_route jsonb;
  v_position bigint;
  v_route_id uuid;
  v_log_id uuid;
  v_tag_id uuid;
  v_old_times jsonb;
  v_existing_route public.routes%rowtype;
  v_route_exists boolean;
  v_update_metadata boolean;
begin
  if v_uid is null or v_uid is distinct from p_expected_user then
    raise exception 'Your account has changed; sign in again' using errcode = '42501';
  end if;
  -- Validate JSON types before casts or writes. Never interpret user text as SQL.
  if p_session is null or jsonb_typeof(p_session) <> 'object' then
    raise exception 'Session must be a JSON object' using errcode = '22023';
  end if;
  if octet_length(p_session::text) > 12582912 then
    raise exception 'Session payload exceeds 12 MiB' using errcode = '22023';
  end if;
  if jsonb_typeof(p_session->'id') is distinct from 'string'
     or jsonb_typeof(p_session->'gym_id') is distinct from 'string'
     or jsonb_typeof(p_session->'session_date') is distinct from 'string'
     or (p_session->>'session_date') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
     or coalesce(jsonb_typeof(p_session->'outlet_id'), 'null') not in ('string','null')
     or coalesce(jsonb_typeof(p_session->'duration_min'), 'null') not in ('number','null')
     or coalesce(jsonb_typeof(p_session->'notes'), 'null') not in ('string','null') then
    raise exception 'Invalid session field types' using errcode = '22023';
  end if;
  v_id := (p_session->>'id')::uuid;
  v_gym := (p_session->>'gym_id')::uuid;
  v_outlet := (p_session->>'outlet_id')::uuid;
  if v_id is null or v_gym is null or
     jsonb_typeof(p_session->'routes') is distinct from 'array' then
    raise exception 'Invalid session' using errcode = '22023';
  end if;
  if jsonb_array_length(p_session->'routes') > 200 then
    raise exception 'At most 200 routes may be logged in one session' using errcode = '22023';
  end if;

  -- Serialize saves to this session. Retain the original timestamps of logs
  -- that are still present after the edit, including when relinking routes.
  perform 1 from public.sessions
    where id = v_id and user_id = v_uid for update;
  select coalesce(jsonb_object_agg(id, created_at), '{}'::jsonb)
    into v_old_times from public.session_route_logs
    where session_id = v_id and user_id = v_uid;

  delete from public.session_route_logs
    where session_id = v_id and user_id = v_uid;
  insert into public.sessions as existing
    (id, user_id, gym_id, outlet_id, session_date, duration_min, notes)
    values (v_id, v_uid, v_gym, v_outlet,
      (p_session->>'session_date')::date,
      (p_session->>'duration_min')::integer,
      coalesce(p_session->>'notes', ''))
    on conflict (id) do update set
      gym_id = excluded.gym_id,
      outlet_id = excluded.outlet_id,
      session_date = excluded.session_date,
      duration_min = excluded.duration_min,
      notes = excluded.notes
    where existing.user_id = v_uid;
  if not found then
    raise exception 'Session not owned by user' using errcode = '42501';
  end if;

  for v_route, v_position in
    select value, ordinality - 1
      from jsonb_array_elements(p_session->'routes') with ordinality
  loop
    if jsonb_typeof(v_route) is distinct from 'object'
       or jsonb_typeof(v_route->'id') is distinct from 'string'
       or jsonb_typeof(v_route->'route_id') is distinct from 'string'
       or jsonb_typeof(v_route->'is_sent') is distinct from 'boolean'
       or jsonb_typeof(v_route->'is_flashed') is distinct from 'boolean'
       or coalesce(jsonb_typeof(v_route->'update_metadata'), 'null') not in ('boolean','null')
       or coalesce(jsonb_typeof(v_route->'attempt_count'), 'null') not in ('number','null')
       or coalesce(jsonb_typeof(v_route->'gym_grade_id'), 'null') not in ('string','null')
       or coalesce(jsonb_typeof(v_route->'original_grade'), 'null') not in ('string','null')
       or coalesce(jsonb_typeof(v_route->'route_label'), 'null') not in ('string','null')
       or coalesce(jsonb_typeof(v_route->'wall'), 'null') not in ('string','null')
       or coalesce(jsonb_typeof(v_route->'notes'), 'null') not in ('string','null')
       or coalesce(jsonb_typeof(v_route->'beta_url'), 'null') not in ('string','null')
       or jsonb_typeof(v_route->'tag_ids') is distinct from 'array' then
      raise exception 'Invalid route field types' using errcode = '22023';
    end if;
    if jsonb_array_length(v_route->'tag_ids') > 100
       or exists (select 1 from jsonb_array_elements(v_route->'tag_ids') as t(value)
                  where jsonb_typeof(t.value) is distinct from 'string') then
      raise exception 'Invalid or too many route tags' using errcode = '22023';
    end if;
    -- Check untrimmed lengths, even on repeat routes with ignored metadata.
    if length(v_route->>'original_grade') > 50 or length(v_route->>'route_label') > 120
       or length(v_route->>'wall') > 120 or length(v_route->>'notes') > 10000
       or length(v_route->>'beta_url') > 2048 then
      raise exception 'Route input too long' using errcode = '22023';
    end if;
    v_route_id := (v_route->>'route_id')::uuid;
    v_log_id := (v_route->>'id')::uuid;
    if v_route_id is null or v_log_id is null or
       jsonb_typeof(v_route->'tag_ids') is distinct from 'array' then
      raise exception 'Invalid route' using errcode = '22023';
    end if;

    -- Lock the physical route. A repeat log inherits existing details;
    -- only an explicit metadata edit updates the grade, label, wall or tags.
    v_update_metadata := coalesce((v_route->>'update_metadata')::boolean, false);
    select * into v_existing_route from public.routes
      where id = v_route_id and user_id = v_uid for update;
    v_route_exists := found;

    if not v_route_exists then
      insert into public.routes
        (id, user_id, gym_id, outlet_id, gym_grade_id, original_grade, route_label, wall)
        values (v_route_id, v_uid, v_gym, v_outlet,
          (v_route->>'gym_grade_id')::uuid,
          btrim(v_route->>'original_grade'),
          nullif(btrim(v_route->>'route_label'), ''),
          nullif(btrim(v_route->>'wall'), ''));
    elsif v_update_metadata then
      update public.routes set
        gym_id = v_gym, outlet_id = v_outlet,
        gym_grade_id = (v_route->>'gym_grade_id')::uuid,
        original_grade = btrim(v_route->>'original_grade'),
        route_label = nullif(btrim(v_route->>'route_label'), ''),
        wall = nullif(btrim(v_route->>'wall'), '')
      where id = v_route_id and user_id = v_uid;
    elsif v_existing_route.gym_id is distinct from v_gym
       or v_existing_route.outlet_id is distinct from v_outlet then
      -- A location correction for a route logged only in this session is
      -- still allowed. The original location guard rejects shared moves.
      update public.routes set
        gym_id = v_gym, outlet_id = v_outlet,
        gym_grade_id = case when v_existing_route.gym_id is distinct from v_gym
          then (select id from public.gym_grades where gym_id = v_gym
            and lower(btrim(label)) = lower(btrim(v_existing_route.original_grade)))
          else v_existing_route.gym_grade_id end
      where id = v_route_id and user_id = v_uid;
    end if;

    -- Don't let stale metadata from an ordinary repeat overwrite tags.
    if not v_route_exists or v_update_metadata then
      delete from public.route_tags rt using public.tags t
        where rt.route_id = v_route_id and rt.tag_id = t.id
          and t.category in ('style', 'hold');
      for v_tag_id in
        select distinct value::uuid from jsonb_array_elements_text(v_route->'tag_ids')
      loop
        if not exists(select 1 from public.tags
          where id = v_tag_id and category in ('style', 'hold')) then
          raise exception 'Invalid style or hold tag' using errcode = '22023';
        end if;
        insert into public.route_tags(route_id, tag_id) values (v_route_id, v_tag_id);
      end loop;
    end if;

    insert into public.session_route_logs
      (id, user_id, session_id, route_id, attempt_count, is_sent, is_flashed,
       notes, beta_url, position, created_at)
      values (v_log_id, v_uid, v_id, v_route_id,
        (v_route->>'attempt_count')::integer,
        (v_route->>'is_sent')::boolean,
        (v_route->>'is_flashed')::boolean,
        nullif(v_route->>'notes', ''),
        nullif(btrim(v_route->>'beta_url'), ''),
        v_position::integer,
        coalesce((v_old_times->>v_log_id::text)::timestamptz, now()));
  end loop;
  return v_id;
end;
$$;



commit;
