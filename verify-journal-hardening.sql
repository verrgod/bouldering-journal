-- Read-only verification. Run in the DEV SQL Editor after applying migration.
-- This returns checks, not user data. Each "passed" value should be true.
with api_tables(name) as (
  values ('gyms'), ('gym_outlets'), ('gym_grades'), ('tags'),
    ('user_grade_estimates'), ('sessions'), ('routes'), ('session_route_logs'), ('route_tags')
), expected_usage as (
  select user_id, 'sessions'::text as category, count(*)::integer as used
    from public.sessions group by user_id
  union all
  select user_id, 'routes', count(*)::integer from public.routes group by user_id
  union all
  select user_id, 'session_route_logs', count(*)::integer from public.session_route_logs group by user_id
)
select 'RLS enabled on all 9 tables' as check_name,
  (select count(*) = 9 and bool_and(c.relrowsecurity)
   from api_tables t join pg_class c on c.relname = t.name
   join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public') as passed
union all select 'Anon has no public journal table privileges',
  not exists (select 1 from api_tables t
    where has_table_privilege('anon', 'public.' || t.name, 'SELECT,INSERT,UPDATE,DELETE'))
union all select 'All catalogue tables are authenticated read-only',
  not exists (select 1 from (values ('gyms'), ('gym_outlets'), ('gym_grades'), ('tags')) t(name)
    where not has_table_privilege('authenticated', 'public.' || t.name, 'SELECT')
      or has_table_privilege('authenticated', 'public.' || t.name, 'INSERT,UPDATE,DELETE'))
union all select 'History view uses invoker permissions',
  (select coalesce('security_invoker=true' = any(reloptions),false)
    from pg_class where oid = 'public.route_log_history'::regclass)
union all select 'Journal RPCs use invoker permissions and authenticated execute only',
  (select count(*) = 2 and bool_and(
       not prosecdef and not has_function_privilege('anon', oid, 'EXECUTE')
       and has_function_privilege('authenticated', oid, 'EXECUTE'))
   from pg_proc where oid in (
      'public.save_journal_session(uuid,jsonb)'::regprocedure,
      'public.get_journal_sessions(uuid)'::regprocedure))
union all select 'Owner ID cannot be directly updated',
  not has_column_privilege('authenticated','public.sessions','user_id','UPDATE')
  and not has_column_privilege('authenticated','public.routes','user_id','UPDATE')
  and not has_column_privilege('authenticated','public.session_route_logs','user_id','UPDATE')
union all select 'Private counter table hidden from API roles',
  not has_schema_privilege('authenticated','journal_private','USAGE')
  and not has_schema_privilege('anon','journal_private','USAGE')
  and not has_table_privilege('authenticated','journal_private.account_usage','SELECT,INSERT,UPDATE,DELETE')
  and not has_function_privilege('authenticated','journal_private.enforce_journal_quota()','EXECUTE')
union all select 'Counters match actual accounts and records',
  not exists (
    select 1 from expected_usage e
    full join journal_private.account_usage a using(user_id,category)
    where coalesce(e.used,0) <> coalesce(a.used,0)
  )
union all select 'Quota triggers installed and enabled',
  (select count(*) = 3 and bool_and(tgenabled in ('O','A'))
   from pg_trigger where tgname = 'journal_quota' and tgrelid in
     ('public.sessions'::regclass,'public.routes'::regclass,'public.session_route_logs'::regclass));
