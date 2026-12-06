-- Read-only audit. No changes to data or permissions.
-- 1. All application tables should have RLS enabled.
SELECT schemaname, tablename, rowsecurity FROM pg_tables WHERE schemaname='public' ORDER BY tablename;
-- 2. Review actual policies and their predicates.
SELECT tablename, policyname, roles, cmd, qual, with_check FROM pg_policies WHERE schemaname='public' ORDER BY tablename,policyname;
-- 3. Profile role must not be writable by anonymous or authenticated users.
SELECT role_name, has_column_privilege(role_name,'public.profiles','role','UPDATE') AS can_update_role FROM (VALUES ('anon'),('authenticated')) AS roles(role_name);
-- 4. Review security-definer functions and their search paths.
SELECT p.proname, pg_get_function_identity_arguments(p.oid) AS arguments, p.proconfig, has_function_privilege('anon',p.oid,'EXECUTE') AS anon_execute FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.prosecdef ORDER BY p.proname;
