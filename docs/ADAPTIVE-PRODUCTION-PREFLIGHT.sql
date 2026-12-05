-- READ-ONLY schema metadata. Does not select application records or run DDL.
-- Verify the dashboard destination BEFORE Run:
-- production qmejrqponmxezdzdvcuj; development oqhiuofzuetsxekcmctv.
select jsonb_build_object(
  'columns', (select jsonb_agg(to_jsonb(c) order by c.table_name, c.ordinal_position)
    from (select table_name, column_name, data_type, is_nullable, ordinal_position
      from information_schema.columns where table_schema = 'public'
      and table_name in ('goals', 'tasks')) c),
  'rls', (select jsonb_agg(jsonb_build_object('table', c.relname,
      'enabled', c.relrowsecurity, 'forced', c.relforcerowsecurity) order by c.relname)
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname in ('goals', 'tasks')),
  'policies', (select jsonb_agg(to_jsonb(p) order by p.tablename, p.policyname)
    from (select tablename, policyname, roles, cmd, qual, with_check
      from pg_policies where schemaname = 'public' and tablename in ('goals', 'tasks')) p),
  'functions', (select jsonb_agg(jsonb_build_object(
      'name', p.proname, 'arguments', pg_get_function_identity_arguments(p.oid),
      'security_definer', p.prosecdef, 'configuration', p.proconfig,
      'body_md5_lf', md5(replace(p.prosrc, chr(13), '')),
      'anon_execute', has_function_privilege('anon', p.oid, 'EXECUTE'),
      'authenticated_execute', has_function_privilege('authenticated', p.oid, 'EXECUTE')) order by p.proname)
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('create_goal_plan', 'create_goal_roadmap', 'touch_goal_updated_at')),
  'constraints', (select jsonb_agg(jsonb_build_object('table', c.relname,
      'name', k.conname, 'definition', pg_get_constraintdef(k.oid)) order by c.relname, k.conname)
    from pg_constraint k join pg_class c on c.oid = k.conrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname in ('goals', 'tasks'))
) as schema_review;
