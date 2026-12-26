-- All writes to a session and its associated logs use one transaction.
-- RLS remains active: neither RPC runs as a privileged definer.
begin;

alter table public.session_route_logs
  add column position integer not null default 0 check (position >= 0);

create function public.save_journal_session(p_expected_user uuid, p_session jsonb)
returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid := (p_session->>'id')::uuid;
  v_gym uuid := (p_session->>'gym_id')::uuid;
  v_outlet uuid := (p_session->>'outlet_id')::uuid;
  v_route jsonb;
  v_position bigint;
  v_route_id uuid;
  v_log_id uuid;
  v_tag_id uuid;
  v_old_times jsonb;
begin
  if v_uid is null or v_uid is distinct from p_expected_user then
    raise exception 'Your account has changed; sign in again' using errcode = '42501';
  end if;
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
    v_route_id := (v_route->>'route_id')::uuid;
    v_log_id := (v_route->>'id')::uuid;
    if v_route_id is null or v_log_id is null or
       jsonb_typeof(v_route->'tag_ids') is distinct from 'array' then
      raise exception 'Invalid route' using errcode = '22023';
    end if;

    -- A route shared by several sessions cannot be moved to another gym:
    -- the existing location integrity trigger rejects that change.
    insert into public.routes as existing
      (id, user_id, gym_id, outlet_id, gym_grade_id, original_grade, route_label, wall)
      values (v_route_id, v_uid, v_gym, v_outlet,
        (v_route->>'gym_grade_id')::uuid,
        btrim(v_route->>'original_grade'),
        nullif(btrim(v_route->>'route_label'), ''),
        nullif(btrim(v_route->>'wall'), ''))
      on conflict (id) do update set
        gym_id = excluded.gym_id, outlet_id = excluded.outlet_id,
        gym_grade_id = excluded.gym_grade_id, original_grade = excluded.original_grade,
        route_label = excluded.route_label, wall = excluded.wall
      where existing.user_id = v_uid;
    if not found then
      raise exception 'Route not owned by user' using errcode = '42501';
    end if;

    -- Styles/holds belong to the physical boulder. Leave other tags intact.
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

-- Return one snapshot of this account's session history, including metadata
-- and tags. The frontend can retain its existing Session and Route shapes.
create function public.get_journal_sessions(p_expected_user uuid)
returns jsonb
language plpgsql stable security invoker set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_result jsonb;
begin
  if v_uid is null or v_uid is distinct from p_expected_user then
    raise exception 'Your account has changed; sign in again' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', s.id, 'createdAt', s.created_at, 'date', s.session_date,
      'gym', g.name, 'outlet', coalesce(o.name, ''),
      'duration', coalesce(s.duration_min::text, ''), 'notes', s.notes,
      'routes', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', l.id, 'routeId', r.id, 'grade', r.original_grade,
          'routeLabel', coalesce(r.route_label, ''), 'wall', coalesce(r.wall, ''),
          'styles', coalesce((
            select string_agg(t.name, ', ' order by t.name)
            from public.route_tags rt join public.tags t on t.id = rt.tag_id
            where rt.route_id = r.id and t.category = 'style'
          ), ''),
          'holds', coalesce((
            select string_agg(t.name, ', ' order by t.name)
            from public.route_tags rt join public.tags t on t.id = rt.tag_id
            where rt.route_id = r.id and t.category = 'hold'
          ), ''),
          'attempts', coalesce(l.attempt_count, 0),
          'result', case when l.is_flashed then 'flash'
                         when l.is_sent then 'send' else 'project' end,
          'video', coalesce(l.beta_url, ''), 'notes', coalesce(l.notes, '')
        ) order by l.position, l.created_at, l.id)
        from public.session_route_logs l
        join public.routes r on r.id = l.route_id and r.user_id = l.user_id
        where l.session_id = s.id and l.user_id = v_uid
      ), '[]'::jsonb)
    ) order by s.session_date desc, s.created_at desc, s.id desc), '[]'::jsonb)
    into v_result
    from public.sessions s join public.gyms g on g.id = s.gym_id
    left join public.gym_outlets o on o.id = s.outlet_id
    where s.user_id = v_uid;
  return v_result;
end;
$$;

revoke all on function public.save_journal_session(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.get_journal_sessions(uuid) from public, anon, authenticated;
grant execute on function public.save_journal_session(uuid, jsonb) to authenticated;
grant execute on function public.get_journal_sessions(uuid) to authenticated;
commit;
