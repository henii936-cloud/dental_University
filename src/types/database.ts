// Temporary types until Supabase types are regenerated
export interface Profile {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  education_type: 'university' | 'high_school';
  stream: 'natural_science' | 'social_science';
  department: string;
  academic_year: number;
  test_date: string | null;
  referral_code: string | null;
  referred_by: string | null;
  created_at: string;
  updated_at: string;
}

export type ContentBlock =
  | { type: 'text'; value: string }
  | { type: 'math'; value: string }
  | { type: 'image'; value: string };

export interface Exam {
  id: string;
  title: string;
  description: string | null;
  stream: 'natural_science' | 'social_science' | 'both';
  department: string | null;
  department_id: string | null;
  academic_year: number;
  duration_minutes: number;
  total_questions: number;
  difficulty: 'easy' | 'medium' | 'hard';
  is_free: boolean;
  price: number;
  is_active: boolean;
  course: string | null;
  chapter: string | null;
  education_type: 'university' | 'high_school';
  created_at: string;
  updated_at: string;
}

export interface Payment {
  id: string;
  user_id: string;
  exam_id: string;
  amount: number;
  screenshot_url: string;
  transaction_reference: string | null;
  status: 'pending' | 'approved' | 'rejected';
  admin_notes: string | null;
  reviewed_at: string | null;
  reviewed_by: string | null;
  created_at: string;
  updated_at: string;
  exam?: Exam;
}

export interface ExamAccess {
  id: string;
  user_id: string;
  exam_id: string;
  granted_at: string;
  expires_at: string | null;
}

export type AppRole = 'admin' | 'moderator' | 'user';

export interface UserRole {
  id: string;
  user_id: string;
  role: AppRole;
}

export interface Chapter {
  id: string;
  exam_id: string;
  name: string;
  order_index: number;
  description: string | null;
  created_at: string;
  updated_at: string;
}
