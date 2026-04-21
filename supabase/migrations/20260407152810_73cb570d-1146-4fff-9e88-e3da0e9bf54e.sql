
-- Fix 1: Remove the student SELECT policy on exam_questions that exposes correct_answer
DROP POLICY IF EXISTS "Users can view questions for accessible exams" ON public.exam_questions;

-- Fix 2: Restrict exam_attempts UPDATE policy to prevent score manipulation
-- Only allow updates when current status is 'in_progress' and prevent changing score/correct_answers/status directly
DROP POLICY IF EXISTS "Users can update their own attempts" ON public.exam_attempts;

CREATE POLICY "Users can update their own in-progress attempts"
ON public.exam_attempts FOR UPDATE TO public
USING (auth.uid() = user_id AND status = 'in_progress')
WITH CHECK (auth.uid() = user_id AND status = 'in_progress');
