-- Read-only verification. Run in DEV, then PROD after deployment.
select 'PostgREST role configuration' as check_name,
  exists (select 1 from pg_catalog.pg_db_role_setting s
          join pg_catalog.pg_roles r on r.oid=s.setrole
          cross join lateral unnest(s.setconfig) c(setting)
          where r.rolname='authenticator'
            and c.setting='pgrst.db_pre_request=journal_api_guard.check_write_budget')
  and not exists (
          select 1 from pg_catalog.pg_db_role_setting s
          join pg_catalog.pg_roles r on r.oid=s.setrole
          cross join lateral unnest(s.setconfig) c(setting)
          where r.rolname='authenticator'
            and c.setting like 'pgrst.db_pre_request=%'
            and c.setting<>'pgrst.db_pre_request=journal_api_guard.check_write_budget') as passed
union all
select 'Restricted counter table and RLS',
  (select relrowsecurity from pg_catalog.pg_class
   where oid='journal_private.api_write_budget'::regclass)
  and not has_schema_privilege('anon','journal_private','USAGE')
  and not has_schema_privilege('authenticated','journal_private','USAGE')
  and not has_table_privilege('anon','journal_private.api_write_budget','SELECT,INSERT,UPDATE,DELETE')
  and not has_table_privilege('authenticated','journal_private.api_write_budget','SELECT,INSERT,UPDATE,DELETE')
  and not has_table_privilege('service_role','journal_private.api_write_budget','SELECT,INSERT,UPDATE,DELETE')
union all
select 'Hook security definer with empty search path',
  (select prosecdef and 'search_path=""'=any(proconfig)
   from pg_catalog.pg_proc where oid='journal_api_guard.check_write_budget()'::regprocedure)
union all
select 'Hook roles have EXECUTE and USAGE but no CREATE',
  has_schema_privilege('anon','journal_api_guard','USAGE')
  and has_schema_privilege('authenticated','journal_api_guard','USAGE')
  and has_function_privilege('anon','journal_api_guard.check_write_budget()','EXECUTE')
  and has_function_privilege('authenticated','journal_api_guard.check_write_budget()','EXECUTE')
  and not has_schema_privilege('anon','journal_api_guard','CREATE')
  and not has_schema_privilege('authenticated','journal_api_guard','CREATE');
