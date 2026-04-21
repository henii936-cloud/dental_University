
-- Drop old assignment-based moderator policies on exams
DROP POLICY IF EXISTS "Moderators can view assigned exams" ON public.exams;
DROP POLICY IF EXISTS "Moderators can create assigned exams" ON public.exams;
DROP POLICY IF EXISTS "Moderators can update assigned exams" ON public.exams;
DROP POLICY IF EXISTS "Moderators can delete assigned exams" ON public.exams;

-- Drop old assignment-based moderator policies on exam_questions
DROP POLICY IF EXISTS "Moderators can manage assigned exam questions" ON public.exam_questions;

-- Drop old assignment-based moderator policies on chapters
DROP POLICY IF EXISTS "Moderators can manage assigned chapters" ON public.chapters;

-- New: Moderators can do everything on exams without assignment filtering
CREATE POLICY "Moderators can manage all exams"
ON public.exams FOR ALL TO authenticated
USING (has_role(auth.uid(), 'moderator'::app_role))
WITH CHECK (has_role(auth.uid(), 'moderator'::app_role));

-- New: Moderators can do everything on exam_questions
CREATE POLICY "Moderators can manage all exam questions"
ON public.exam_questions FOR ALL TO authenticated
USING (has_role(auth.uid(), 'moderator'::app_role))
WITH CHECK (has_role(auth.uid(), 'moderator'::app_role));

-- New: Moderators can manage all chapters
CREATE POLICY "Moderators can manage all chapters"
ON public.chapters FOR ALL TO authenticated
USING (has_role(auth.uid(), 'moderator'::app_role))
WITH CHECK (has_role(auth.uid(), 'moderator'::app_role));
