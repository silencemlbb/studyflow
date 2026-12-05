BEGIN;
CREATE TABLE IF NOT EXISTS public.submissions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 task_id uuid NOT NULL REFERENCES public.class_tasks(id) ON DELETE CASCADE,
 student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 answer text NOT NULL CHECK (length(btrim(answer)) BETWEEN 1 AND 20000),
 submitted_at timestamptz NOT NULL DEFAULT now(),
 grade integer CHECK (grade BETWEEN 0 AND 100),
 feedback text NOT NULL DEFAULT '' CHECK (length(feedback)<=4000),
 UNIQUE(task_id, student_id)
);
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.submissions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.submissions TO authenticated;
GRANT INSERT (task_id,student_id,answer) ON public.submissions TO authenticated;
GRANT UPDATE (grade,feedback) ON public.submissions TO authenticated;
DROP POLICY IF EXISTS submissions_read ON public.submissions;
CREATE POLICY submissions_read ON public.submissions FOR SELECT TO authenticated USING (
 student_id=auth.uid() OR (EXISTS (SELECT 1 FROM public.class_tasks t WHERE t.id=task_id AND t.teacher_id=auth.uid()) AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=auth.uid() AND p.role='teacher'))
);
DROP POLICY IF EXISTS submissions_send ON public.submissions;
CREATE POLICY submissions_send ON public.submissions FOR INSERT TO authenticated WITH CHECK (
 student_id=auth.uid() AND grade IS NULL AND feedback='' AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=auth.uid() AND p.role='student')
);
DROP POLICY IF EXISTS submissions_grade ON public.submissions;
CREATE POLICY submissions_grade ON public.submissions FOR UPDATE TO authenticated USING (
 EXISTS (SELECT 1 FROM public.class_tasks t WHERE t.id=task_id AND t.teacher_id=auth.uid()) AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=auth.uid() AND p.role='teacher')
) WITH CHECK (
 EXISTS (SELECT 1 FROM public.class_tasks t WHERE t.id=task_id AND t.teacher_id=auth.uid()) AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=auth.uid() AND p.role='teacher')
);
COMMIT;
