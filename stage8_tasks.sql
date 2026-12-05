BEGIN;
ALTER TABLE public.class_tasks ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '' CHECK(length(description)<=20000), ADD COLUMN IF NOT EXISTS criteria text NOT NULL DEFAULT '' CHECK(length(criteria)<=4000), ADD COLUMN IF NOT EXISTS attachment jsonb;
ALTER TABLE public.submissions ADD COLUMN IF NOT EXISTS attachment jsonb;
CREATE OR REPLACE FUNCTION public.sf_valid_attachment(a jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT a IS NULL OR COALESCE(jsonb_typeof(a)='object' AND jsonb_typeof(a->'name')='string' AND jsonb_typeof(a->'data')='string' AND length(a->>'name') BETWEEN 1 AND 255 AND (a->>'name') ~* '\.(pdf|doc|docx|png|jpg|jpeg|webp|txt)$' AND length(a->>'data') BETWEEN 4 AND 2796204 AND (a->>'data') ~ '^[A-Za-z0-9+/]+={0,2}$',false);
$$;
ALTER TABLE public.class_tasks DROP CONSTRAINT IF EXISTS sf_task_attachment_check;
ALTER TABLE public.class_tasks ADD CONSTRAINT sf_task_attachment_check CHECK(public.sf_valid_attachment(attachment));
ALTER TABLE public.submissions DROP CONSTRAINT IF EXISTS sf_submission_attachment_check;
ALTER TABLE public.submissions ADD CONSTRAINT sf_submission_attachment_check CHECK(public.sf_valid_attachment(attachment));
ALTER TABLE public.submissions DROP CONSTRAINT IF EXISTS submissions_answer_check;
ALTER TABLE public.submissions ADD CONSTRAINT submissions_answer_check CHECK(length(answer)<=20000 AND (length(btrim(answer))>0 OR attachment IS NOT NULL));
GRANT UPDATE(subject,description,criteria,attachment) ON public.class_tasks TO authenticated;
GRANT INSERT(attachment) ON public.submissions TO authenticated;
-- Profile changes must not permit users to change their role.
REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE(display_name,tasks) ON public.profiles TO authenticated;
COMMIT;
