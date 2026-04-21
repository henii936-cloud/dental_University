
-- Moderator assignments table
CREATE TABLE public.moderator_assignments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  moderator_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  department_id UUID REFERENCES public.departments(id) ON DELETE CASCADE,
  course_id UUID REFERENCES public.courses(id) ON DELETE CASCADE,
  assigned_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  assigned_by UUID NOT NULL REFERENCES auth.users(id),
  UNIQUE(moderator_user_id, department_id, course_id)
);

ALTER TABLE public.moderator_assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage moderator assignments"
  ON public.moderator_assignments FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Moderators can view their own assignments"
  ON public.moderator_assignments FOR SELECT
  TO authenticated
  USING (auth.uid() = moderator_user_id);

-- Moderator login logs table
CREATE TABLE public.moderator_login_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  moderator_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  login_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  ip_address TEXT,
  status TEXT NOT NULL DEFAULT 'success'
);

ALTER TABLE public.moderator_login_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view all login logs"
  ON public.moderator_login_logs FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Moderators can insert their own login logs"
  ON public.moderator_login_logs FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = moderator_user_id);

-- Allow admins to manage moderator roles
CREATE POLICY "Admins can manage user roles"
  ON public.user_roles FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Allow admins to view all profiles (for moderator management)
CREATE POLICY "Admins can view all profiles"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
