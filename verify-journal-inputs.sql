-- Run after both migrations in DEV. Read-only; every result should be true.
select 'Input constraints installed and validated' as check_name,
 (select count(*)=6 from pg_constraint where convalidated and
  ((conrelid='public.sessions'::regclass and conname='sessions_calendar_date_check')
   or (conrelid='public.routes'::regclass and conname in ('routes_raw_grade_length_check','routes_calendar_dates_check'))
   or (conrelid='public.session_route_logs'::regclass and conname in ('logs_position_beta_limit','logs_beta_url_authority_check','logs_created_at_finite_check'))))
 as passed
union all
select 'Sessions, routes and grade estimates timestamps not insertable from API',
 not has_column_privilege('authenticated','public.sessions','created_at','INSERT')
 and not has_column_privilege('authenticated','public.sessions','updated_at','INSERT')
 and not has_column_privilege('authenticated','public.routes','created_at','INSERT')
 and not has_column_privilege('authenticated','public.user_grade_estimates','created_at','INSERT')
union all
select 'Journal RPC still uses invoker privileges and private search path',
 (select not prosecdef and 'search_path=""'=any(proconfig) from pg_proc
 where oid='public.save_journal_session(uuid,jsonb)'::regprocedure);
