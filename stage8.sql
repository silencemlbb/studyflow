BEGIN;
CREATE TABLE IF NOT EXISTS public.study_groups (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 teacher_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 name text NOT NULL CHECK(length(btrim(name)) BETWEEN 1 AND 100),
 invite_code uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE
);
CREATE TABLE IF NOT EXISTS public.group_members (
 group_id uuid NOT NULL REFERENCES public.study_groups(id) ON DELETE CASCADE,
 student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 PRIMARY KEY(group_id,student_id)
);
ALTER TABLE public.study_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.study_groups,public.group_members FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.study_groups,public.group_members TO authenticated;
GRANT INSERT(name,teacher_id) ON public.study_groups TO authenticated;
CREATE OR REPLACE FUNCTION public.sf_owns_group(g uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.study_groups x JOIN public.profiles p ON p.id=x.teacher_id WHERE x.id=g AND x.teacher_id=auth.uid() AND p.role='teacher');
$$;
CREATE OR REPLACE FUNCTION public.sf_member(g uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.group_members m WHERE m.group_id=g AND m.student_id=auth.uid());
$$;
CREATE OR REPLACE FUNCTION public.sf_join_group(code uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
 DECLARE gid uuid;
 BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND role='student') THEN RAISE EXCEPTION 'Student role required'; END IF;
 SELECT id INTO gid FROM public.study_groups WHERE invite_code=code;
 IF gid IS NULL THEN RAISE EXCEPTION 'Invalid invitation code'; END IF;
 INSERT INTO public.group_members(group_id,student_id) VALUES(gid,auth.uid()) ON CONFLICT DO NOTHING;
 END;
$$;
CREATE OR REPLACE FUNCTION public.sf_student_names() RETURNS TABLE(student_id uuid,display_name text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT p.id,p.display_name FROM public.profiles p WHERE p.role='student' AND EXISTS(SELECT 1 FROM public.profiles me WHERE me.id=auth.uid() AND me.role='teacher') AND (
 EXISTS(SELECT 1 FROM public.group_members m JOIN public.study_groups g ON g.id=m.group_id WHERE m.student_id=p.id AND g.teacher_id=auth.uid()) OR
 EXISTS(SELECT 1 FROM public.submissions s JOIN public.class_tasks t ON t.id=s.task_id WHERE s.student_id=p.id AND t.teacher_id=auth.uid()));
$$;
REVOKE ALL ON FUNCTION public.sf_owns_group(uuid),public.sf_member(uuid),public.sf_join_group(uuid),public.sf_student_names() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.sf_owns_group(uuid),public.sf_member(uuid),public.sf_join_group(uuid),public.sf_student_names() TO authenticated;
DROP POLICY IF EXISTS sf_groups_read ON public.study_groups;
CREATE POLICY sf_groups_read ON public.study_groups FOR SELECT TO authenticated USING (public.sf_owns_group(id) OR public.sf_member(id));
DROP POLICY IF EXISTS sf_groups_create ON public.study_groups;
CREATE POLICY sf_groups_create ON public.study_groups FOR INSERT TO authenticated WITH CHECK(teacher_id=auth.uid() AND EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND role='teacher'));
DROP POLICY IF EXISTS sf_members_read ON public.group_members;
CREATE POLICY sf_members_read ON public.group_members FOR SELECT TO authenticated USING(student_id=auth.uid() OR public.sf_owns_group(group_id));
ALTER TABLE public.class_tasks ADD COLUMN IF NOT EXISTS group_id uuid REFERENCES public.study_groups(id) ON DELETE RESTRICT;
GRANT UPDATE(group_id) ON public.class_tasks TO authenticated;
DROP POLICY IF EXISTS class_tasks_read ON public.class_tasks;
CREATE POLICY class_tasks_read ON public.class_tasks FOR SELECT TO authenticated USING(group_id IS NULL OR teacher_id=auth.uid() OR public.sf_member(group_id));
DROP POLICY IF EXISTS teacher_publish ON public.class_tasks;
CREATE POLICY teacher_publish ON public.class_tasks FOR INSERT TO authenticated WITH CHECK(teacher_id=auth.uid() AND EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND role='teacher') AND (group_id IS NULL OR public.sf_owns_group(group_id)));
DROP POLICY IF EXISTS teacher_edit_own ON public.class_tasks;
CREATE POLICY teacher_edit_own ON public.class_tasks FOR UPDATE TO authenticated USING(teacher_id=auth.uid() AND EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND role='teacher')) WITH CHECK(teacher_id=auth.uid() AND EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND role='teacher') AND (group_id IS NULL OR public.sf_owns_group(group_id)));
-- Keep the audience fixed after publication so existing grades remain visible.
REVOKE UPDATE(group_id) ON public.class_tasks FROM authenticated;
DROP POLICY IF EXISTS submissions_send ON public.submissions;
CREATE POLICY submissions_send ON public.submissions FOR INSERT TO authenticated WITH CHECK(student_id=auth.uid() AND grade IS NULL AND feedback='' AND EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=auth.uid() AND p.role='student') AND EXISTS(SELECT 1 FROM public.class_tasks t WHERE t.id=task_id AND (t.group_id IS NULL OR public.sf_member(t.group_id))));
COMMIT;
