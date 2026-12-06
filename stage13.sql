BEGIN;
CREATE TABLE IF NOT EXISTS public.sf_notifications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 kind text NOT NULL CHECK(kind IN ('task','submission','grade','lesson','lesson_changed','lesson_removed')),
 title text NOT NULL, detail text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now(), is_read boolean NOT NULL DEFAULT false
);
ALTER TABLE public.sf_notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sf_notifications FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE(is_read) ON public.sf_notifications TO authenticated;
DROP POLICY IF EXISTS sf_notifications_read ON public.sf_notifications;
CREATE POLICY sf_notifications_read ON public.sf_notifications FOR SELECT TO authenticated USING(recipient_id=auth.uid());
DROP POLICY IF EXISTS sf_notifications_mark ON public.sf_notifications;
CREATE POLICY sf_notifications_mark ON public.sf_notifications FOR UPDATE TO authenticated USING(recipient_id=auth.uid()) WITH CHECK(recipient_id=auth.uid());
CREATE INDEX IF NOT EXISTS sf_notifications_recipient_idx ON public.sf_notifications(recipient_id,created_at DESC);
CREATE OR REPLACE FUNCTION public.sf_notify_task() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 INSERT INTO public.sf_notifications(recipient_id,kind,title)
 SELECT p.id,'task',NEW.title FROM public.profiles p WHERE p.role='student' AND (NEW.group_id IS NULL OR EXISTS(SELECT 1 FROM public.group_members m WHERE m.group_id=NEW.group_id AND m.student_id=p.id));
 RETURN NEW;
END; $$;
CREATE OR REPLACE FUNCTION public.sf_notify_submission() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF TG_OP='INSERT' THEN
 INSERT INTO public.sf_notifications(recipient_id,kind,title) SELECT t.teacher_id,'submission',t.title FROM public.class_tasks t WHERE t.id=NEW.task_id;
 ELSIF NEW.grade IS NOT NULL AND NEW.grade IS DISTINCT FROM OLD.grade THEN
 INSERT INTO public.sf_notifications(recipient_id,kind,title,detail) SELECT NEW.student_id,'grade',t.title,NEW.grade::text || '/100' FROM public.class_tasks t WHERE t.id=NEW.task_id;
 END IF;
 RETURN NEW;
END; $$;
CREATE OR REPLACE FUNCTION public.sf_notify_lesson() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r public.sf_lessons%ROWTYPE; k text;
BEGIN
 IF TG_OP='DELETE' THEN r:=OLD; k:='lesson_removed'; ELSIF TG_OP='UPDATE' THEN IF NEW IS NOT DISTINCT FROM OLD THEN RETURN NEW; END IF; r:=NEW; k:='lesson_changed'; ELSE r:=NEW; k:='lesson'; END IF;
 INSERT INTO public.sf_notifications(recipient_id,kind,title,detail)
 SELECT m.student_id,k,c.title,r.lesson_date::text || ' · ' || left(r.starts::text,5) FROM public.sf_courses c JOIN public.group_members m ON m.group_id=c.group_id JOIN public.profiles p ON p.id=m.student_id WHERE c.id=r.course_id AND p.role='student';
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.sf_notify_task(),public.sf_notify_submission(),public.sf_notify_lesson() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS sf_notify_task_trigger ON public.class_tasks;
CREATE TRIGGER sf_notify_task_trigger AFTER INSERT ON public.class_tasks FOR EACH ROW EXECUTE FUNCTION public.sf_notify_task();
DROP TRIGGER IF EXISTS sf_notify_submission_trigger ON public.submissions;
CREATE TRIGGER sf_notify_submission_trigger AFTER INSERT OR UPDATE OF grade ON public.submissions FOR EACH ROW EXECUTE FUNCTION public.sf_notify_submission();
DROP TRIGGER IF EXISTS sf_notify_lesson_trigger ON public.sf_lessons;
CREATE TRIGGER sf_notify_lesson_trigger AFTER INSERT OR UPDATE OR DELETE ON public.sf_lessons FOR EACH ROW EXECUTE FUNCTION public.sf_notify_lesson();
COMMIT;
