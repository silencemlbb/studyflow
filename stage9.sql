BEGIN;
-- Administrative access is checked in the database, never trusted from the UI.
CREATE OR REPLACE FUNCTION public.sf_admin_users()
RETURNS TABLE(id uuid, display_name text, email text, role text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=auth.uid() AND p.role='admin') THEN RAISE EXCEPTION 'Admin role required' USING ERRCODE='42501'; END IF;
 RETURN QUERY SELECT p.id,p.display_name,u.email::text,p.role FROM public.profiles p JOIN auth.users u ON u.id=p.id ORDER BY u.email;
END; $$;
CREATE OR REPLACE FUNCTION public.sf_admin_set_role(target_id uuid, new_role text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE old_role text;
BEGIN
 -- Serialize role changes and check permission after taking the lock.
 PERFORM pg_catalog.pg_advisory_xact_lock(921109);
 IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=auth.uid() AND p.role='admin') THEN RAISE EXCEPTION 'Admin role required' USING ERRCODE='42501'; END IF;
 IF new_role IS NULL OR new_role NOT IN ('student','teacher','admin') OR target_id IS NULL OR target_id=auth.uid() THEN RAISE EXCEPTION 'Invalid role or target'; END IF;
 SELECT p.role INTO old_role FROM public.profiles p WHERE p.id=target_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'User not found'; END IF;
 IF old_role=new_role THEN RETURN; END IF;
 -- Do not orphan existing coursework or group ownership.
 IF EXISTS(SELECT 1 FROM public.study_groups g WHERE g.teacher_id=target_id) OR EXISTS(SELECT 1 FROM public.class_tasks t WHERE t.teacher_id=target_id) OR EXISTS(SELECT 1 FROM public.group_members m WHERE m.student_id=target_id) OR EXISTS(SELECT 1 FROM public.submissions s WHERE s.student_id=target_id) THEN RAISE EXCEPTION 'User has coursework or group membership; role change blocked'; END IF;
 UPDATE public.profiles SET role=new_role WHERE id=target_id;
END; $$;
CREATE OR REPLACE FUNCTION public.sf_admin_groups()
RETURNS TABLE(id uuid, name text, teacher_name text, member_count bigint, task_count bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=auth.uid() AND p.role='admin') THEN RAISE EXCEPTION 'Admin role required' USING ERRCODE='42501'; END IF;
 RETURN QUERY SELECT g.id,g.name,p.display_name,(SELECT count(*) FROM public.group_members m WHERE m.group_id=g.id),(SELECT count(*) FROM public.class_tasks t WHERE t.group_id=g.id) FROM public.study_groups g JOIN public.profiles p ON p.id=g.teacher_id ORDER BY g.name;
END; $$;
REVOKE ALL ON FUNCTION public.sf_admin_users(), public.sf_admin_set_role(uuid,text), public.sf_admin_groups() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sf_admin_users(), public.sf_admin_set_role(uuid,text), public.sf_admin_groups() TO authenticated;
-- Keep ordinary profile editing limited to safe columns.
REVOKE UPDATE ON public.profiles FROM PUBLIC, anon, authenticated;
GRANT UPDATE(display_name,tasks) ON public.profiles TO authenticated;
COMMIT;
-- Bootstrap separately in SQL Editor using the ID of a NEW dedicated account:
-- UPDATE public.profiles SET role='admin' WHERE id='YOUR_NEW_ACCOUNT_UUID' RETURNING id,role;
