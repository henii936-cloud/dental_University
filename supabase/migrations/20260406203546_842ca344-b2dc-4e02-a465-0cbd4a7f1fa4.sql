
-- Moderators can SELECT exams for their assigned departments or courses
CREATE POLICY "Moderators can view assigned exams"
ON public.exams
FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'moderator') AND (
    EXISTS (
      SELECT 1 FROM public.moderator_assignments ma
      WHERE ma.moderator_user_id = auth.uid()
      AND (
        (ma.department_id IS NOT NULL AND ma.department_id = exams.department_id)
        OR (ma.course_id IS NOT NULL AND ma.course_id::text = exams.course)
      )
    )
  )
);

-- Moderators can INSERT exams for their assigned departments or courses
CREATE POLICY "Moderators can create assigned exams"
ON public.exams
FOR INSERT
TO authenticated
WITH CHECK (
  has_role(auth.uid(), 'moderator') AND (
    EXISTS (
      SELECT 1 FROM public.moderator_assignments ma
      WHERE ma.moderator_user_id = auth.uid()
      AND (
        (ma.department_id IS NOT NULL AND ma.department_id = exams.department_id)
        OR (ma.course_id IS NOT NULL AND ma.course_id::text = exams.course)
      )
    )
  )
);

-- Moderators can UPDATE exams for their assigned departments or courses
CREATE POLICY "Moderators can update assigned exams"
ON public.exams
FOR UPDATE
TO authenticated
USING (
  has_role(auth.uid(), 'moderator') AND (
    EXISTS (
      SELECT 1 FROM public.moderator_assignments ma
      WHERE ma.moderator_user_id = auth.uid()
      AND (
        (ma.department_id IS NOT NULL AND ma.department_id = exams.department_id)
        OR (ma.course_id IS NOT NULL AND ma.course_id::text = exams.course)
      )
    )
  )
);

-- Moderators can DELETE exams for their assigned departments or courses
CREATE POLICY "Moderators can delete assigned exams"
ON public.exams
FOR DELETE
TO authenticated
USING (
  has_role(auth.uid(), 'moderator') AND (
    EXISTS (
      SELECT 1 FROM public.moderator_assignments ma
      WHERE ma.moderator_user_id = auth.uid()
      AND (
        (ma.department_id IS NOT NULL AND ma.department_id = exams.department_id)
        OR (ma.course_id IS NOT NULL AND ma.course_id::text = exams.course)
      )
    )
  )
);

-- Moderators can manage exam_questions for exams they have access to
CREATE POLICY "Moderators can manage assigned exam questions"
ON public.exam_questions
FOR ALL
TO authenticated
USING (
  has_role(auth.uid(), 'moderator') AND (
    EXISTS (
      SELECT 1 FROM public.exams e
      JOIN public.moderator_assignments ma ON ma.moderator_user_id = auth.uid()
      WHERE e.id = exam_questions.exam_id
      AND (
        (ma.department_id IS NOT NULL AND ma.department_id = e.department_id)
        OR (ma.course_id IS NOT NULL AND ma.course_id::text = e.course)
      )
    )
  )
);

-- Moderators can manage chapters for exams they have access to
CREATE POLICY "Moderators can manage assigned chapters"
ON public.chapters
FOR ALL
TO authenticated
USING (
  has_role(auth.uid(), 'moderator') AND (
    EXISTS (
      SELECT 1 FROM public.exams e
      JOIN public.moderator_assignments ma ON ma.moderator_user_id = auth.uid()
      WHERE e.id = chapters.exam_id
      AND (
        (ma.department_id IS NOT NULL AND ma.department_id = e.department_id)
        OR (ma.course_id IS NOT NULL AND ma.course_id::text = e.course)
      )
    )
  )
);
