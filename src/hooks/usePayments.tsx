import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Payment, ExamAccess } from '@/types/database';
import { useAuth } from './useAuth';
import { toast } from 'sonner';

export function usePayments() {
  const { user } = useAuth();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [examAccess, setExamAccess] = useState<ExamAccess[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      fetchPayments();
      fetchExamAccess();
    } else {
      setPayments([]);
      setExamAccess([]);
      setLoading(false);
    }
  }, [user]);

  const fetchPayments = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from('payments')
      .select(`
        *,
        exam:exams(*)
      `)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching payments:', error);
    } else {
      setPayments(data as unknown as Payment[]);
    }
    setLoading(false);
  };

  const fetchExamAccess = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from('exam_access')
      .select('*')
      .eq('user_id', user.id);

    if (error) {
      console.error('Error fetching exam access:', error);
    } else {
      setExamAccess(data as unknown as ExamAccess[]);
    }
  };

  const hasExamAccess = (examId: string): boolean => {
    return examAccess.some(access => access.exam_id === examId);
  };

  const getPaymentStatus = (examId: string): Payment['status'] | null => {
    const payment = payments.find(p => p.exam_id === examId);
    return payment?.status ?? null;
  };

  const submitPayment = async (
    examId: string,
    amount: number,
    screenshotFile: File,
    transactionReference?: string
  ) => {
    if (!user) {
      toast.error('You must be logged in to submit a payment');
      return { success: false };
    }

    try {
      // Upload screenshot
      const fileExt = screenshotFile.name.split('.').pop();
      const fileName = `${user.id}/${examId}-${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('payment-screenshots')
        .upload(fileName, screenshotFile);

      if (uploadError) {
        console.error('Upload error:', uploadError);
        toast.error('Failed to upload screenshot');
        return { success: false };
      }

      // Get the URL
      const { data: urlData } = supabase.storage
        .from('payment-screenshots')
        .getPublicUrl(fileName);

      // Create payment record
      const { error: paymentError } = await supabase
        .from('payments')
        .insert({
          user_id: user.id,
          exam_id: examId,
          amount,
          screenshot_url: urlData.publicUrl,
          transaction_reference: transactionReference || null,
          status: 'pending'
        });

      if (paymentError) {
        console.error('Payment error:', paymentError);
        toast.error('Failed to submit payment');
        return { success: false };
      }

      toast.success('Payment submitted successfully! Waiting for approval.');
      await fetchPayments();
      return { success: true };
    } catch (error) {
      console.error('Error submitting payment:', error);
      toast.error('An error occurred while submitting payment');
      return { success: false };
    }
  };

  return {
    payments,
    examAccess,
    loading,
    hasExamAccess,
    getPaymentStatus,
    submitPayment,
    refetch: fetchPayments
  };
}
