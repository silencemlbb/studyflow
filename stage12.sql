BEGIN;
CREATE TABLE IF NOT EXISTS public.sf_courses (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), group_id uuid NOT NULL REFERENCES public.study_groups(id) ON DELETE CASCADE,
 title text NOT NULL CHECK(length(btrim(title)) BETWEEN 1 AND 150), description text NOT NULL DEFAULT '' CHECK(length(description)<=2000)
);
CREATE TABLE IF NOT EXISTS public.sf_lessons (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), course_id uuid NOT NULL REFERENCES public.sf_courses(id) ON DELETE CASCADE,
 lesson_date date NOT NULL, starts time NOT NULL, ends time NOT NULL CHECK(ends>starts), room text NOT NULL DEFAULT '' CHECK(length(room)<=100)
);
ALTER TABLE public.sf_courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sf_lessons ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sf_courses, public.sf_lessons FROM PUBLIC,anon,authenticated;
GRANT SELECT,DELETE ON public.sf_courses,public.sf_lessons TO authenticated;
GRANT INSERT(group_id,title,description),UPDATE(title,description) ON public.sf_courses TO authenticated;
GRANT INSERT(course_id,lesson_date,starts,ends,room),UPDATE(lesson_date,starts,ends,room) ON public.sf_lessons TO authenticated;
DROP POLICY IF EXISTS courses_read ON public.sf_courses;
CREATE POLICY courses_read ON public.sf_courses FOR SELECT TO authenticated USING(public.sf_owns_group(group_id) OR public.sf_member(group_id));
DROP POLICY IF EXISTS courses_write ON public.sf_courses;
CREATE POLICY courses_write ON public.sf_courses FOR ALL TO authenticated USING(public.sf_owns_group(group_id)) WITH CHECK(public.sf_owns_group(group_id));
DROP POLICY IF EXISTS lessons_read ON public.sf_lessons;
CREATE POLICY lessons_read ON public.sf_lessons FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.sf_courses c WHERE c.id=course_id));
DROP POLICY IF EXISTS lessons_write ON public.sf_lessons;
CREATE POLICY lessons_write ON public.sf_lessons FOR ALL TO authenticated USING(EXISTS(SELECT 1 FROM public.sf_courses c WHERE c.id=course_id AND public.sf_owns_group(c.group_id))) WITH CHECK(EXISTS(SELECT 1 FROM public.sf_courses c WHERE c.id=course_id AND public.sf_owns_group(c.group_id)));
CREATE INDEX IF NOT EXISTS sf_courses_group_idx ON public.sf_courses(group_id);
CREATE INDEX IF NOT EXISTS sf_lessons_course_date_idx ON public.sf_lessons(course_id,lesson_date);
COMMIT;
