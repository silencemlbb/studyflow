BEGIN;
GRANT UPDATE (title, due_date), DELETE ON public.class_tasks TO authenticated;
DROP POLICY IF EXISTS teacher_edit_own ON public.class_tasks;
CREATE POLICY teacher_edit_own ON public.class_tasks FOR UPDATE TO authenticated
USING (teacher_id = auth.uid() AND EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'teacher'))
WITH CHECK (teacher_id = auth.uid() AND EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'teacher'));
DROP POLICY IF EXISTS teacher_delete_own ON public.class_tasks;
CREATE POLICY teacher_delete_own ON public.class_tasks FOR DELETE TO authenticated
USING (teacher_id = auth.uid() AND EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'teacher'));
COMMIT;
