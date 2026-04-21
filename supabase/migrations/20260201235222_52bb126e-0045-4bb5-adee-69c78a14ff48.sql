-- Add department_id column to exams table
ALTER TABLE public.exams ADD COLUMN department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL;

-- Create index for better query performance
CREATE INDEX idx_exams_department_id ON public.exams(department_id);