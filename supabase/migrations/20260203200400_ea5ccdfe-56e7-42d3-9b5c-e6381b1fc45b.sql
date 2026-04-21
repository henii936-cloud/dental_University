-- Create chapters table
CREATE TABLE public.chapters (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    order_index INTEGER NOT NULL DEFAULT 0,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Add chapter_id to exam_questions
ALTER TABLE public.exam_questions 
ADD COLUMN chapter_id UUID REFERENCES public.chapters(id) ON DELETE SET NULL;

-- Enable RLS on chapters
ALTER TABLE public.chapters ENABLE ROW LEVEL SECURITY;

-- RLS policies for chapters
CREATE POLICY "Admins can manage chapters" 
ON public.chapters 
FOR ALL 
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users can view chapters for accessible exams" 
ON public.chapters 
FOR SELECT 
USING (
    EXISTS (
        SELECT 1 FROM exams e
        WHERE e.id = chapters.exam_id
        AND (e.is_free = true OR EXISTS (
            SELECT 1 FROM exam_access ea
            WHERE ea.exam_id = e.id AND ea.user_id = auth.uid()
        ))
    )
);

-- Create index for performance
CREATE INDEX idx_chapters_exam_id ON public.chapters(exam_id);
CREATE INDEX idx_exam_questions_chapter_id ON public.exam_questions(chapter_id);

-- Add trigger for updated_at
CREATE TRIGGER update_chapters_updated_at
    BEFORE UPDATE ON public.chapters
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();