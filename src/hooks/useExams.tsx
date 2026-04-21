import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Exam } from '@/types/database';

export function useExams() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchExams();
  }, []);

  const fetchExams = async () => {
    const { data, error } = await supabase
      .from('exams')
      .select('*')
      .eq('is_active', true)
      .order('academic_year', { ascending: true });

    if (error) {
      console.error('Error fetching exams:', error);
    } else {
      setExams(data as unknown as Exam[]);
    }
    setLoading(false);
  };

  const getExamsByYear = (year: number) => {
    return exams.filter(exam => exam.academic_year === year);
  };

  const getExamById = (id: string) => {
    return exams.find(exam => exam.id === id);
  };

  return {
    exams,
    loading,
    getExamsByYear,
    getExamById,
    refetch: fetchExams
  };
}
