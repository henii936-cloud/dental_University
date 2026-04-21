
-- 1. Add education_type to profiles
ALTER TABLE public.profiles 
  ADD COLUMN IF NOT EXISTS education_type text NOT NULL DEFAULT 'university',
  ADD COLUMN IF NOT EXISTS test_date date;

-- 2. Add education_type, chapter to exams
ALTER TABLE public.exams 
  ADD COLUMN IF NOT EXISTS education_type text NOT NULL DEFAULT 'university',
  ADD COLUMN IF NOT EXISTS chapter text;

-- 3. Add education_type, stream, academic_year, description to courses
ALTER TABLE public.courses 
  ADD COLUMN IF NOT EXISTS education_type text NOT NULL DEFAULT 'university',
  ADD COLUMN IF NOT EXISTS stream text,
  ADD COLUMN IF NOT EXISTS academic_year integer;

-- 4. Add rich content blocks to exam_questions
-- content_blocks: array of { type: 'text'|'math'|'image', value: string }
-- option_blocks: array of arrays (one block-array per option)
ALTER TABLE public.exam_questions
  ADD COLUMN IF NOT EXISTS content_blocks jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS option_blocks jsonb DEFAULT '[]'::jsonb;

-- 5. Create saved_questions table (referenced in code but missing)
CREATE TABLE IF NOT EXISTS public.saved_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  question_id uuid NOT NULL REFERENCES public.exam_questions(id) ON DELETE CASCADE,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (user_id, question_id)
);

ALTER TABLE public.saved_questions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own saved questions"
  ON public.saved_questions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can save questions"
  ON public.saved_questions FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can unsave their questions"
  ON public.saved_questions FOR DELETE
  USING (auth.uid() = user_id);

-- 6. Create public bucket for question images
INSERT INTO storage.buckets (id, name, public)
VALUES ('question-images', 'question-images', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for question-images bucket
CREATE POLICY "Question images are publicly viewable"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'question-images');

CREATE POLICY "Admins and moderators can upload question images"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'question-images' 
    AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'))
  );

CREATE POLICY "Admins and moderators can update question images"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'question-images' 
    AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'))
  );

CREATE POLICY "Admins and moderators can delete question images"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'question-images' 
    AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'))
  );

-- 7. Update handle_new_user trigger to include education_type from metadata
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
    INSERT INTO public.profiles (user_id, full_name, email, stream, department, academic_year, education_type)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'stream', 'natural_science'),
        COALESCE(NEW.raw_user_meta_data->>'department', ''),
        COALESCE((NEW.raw_user_meta_data->>'academic_year')::integer, 1),
        COALESCE(NEW.raw_user_meta_data->>'education_type', 'university')
    );
    RETURN NEW;
END;
$function$;
