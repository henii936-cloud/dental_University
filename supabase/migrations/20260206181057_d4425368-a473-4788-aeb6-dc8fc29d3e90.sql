-- Add course column to exams table for freshman exams
ALTER TABLE public.exams ADD COLUMN course text DEFAULT NULL;

-- Add comment for clarity
COMMENT ON COLUMN public.exams.course IS 'Course name, used primarily for freshman exams';