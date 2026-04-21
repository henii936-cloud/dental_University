import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';

export interface Referral {
  id: string;
  referrer_id: string;
  referred_user_id: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface ReferralBalance {
  total_earned: number;
  available_balance: number;
  total_withdrawn: number;
  total_credits_used: number;
}

export interface Commission {
  id: string;
  referral_id: string;
  referrer_id: string;
  payment_id: string;
  amount: number;
  commission_rate: number;
  created_at: string;
}

export interface Payout {
  id: string;
  user_id: string;
  amount: number;
  type: string;
  status: string;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
}

export function useReferrals() {
  const { user, profile } = useAuth();
  const [referrals, setReferrals] = useState<any[]>([]);
  const [balance, setBalance] = useState<ReferralBalance>({
    total_earned: 0,
    available_balance: 0,
    total_withdrawn: 0,
    total_credits_used: 0,
  });
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [loading, setLoading] = useState(true);

  const referralLink = profile?.referral_code
    ? `${window.location.origin}/register?ref=${profile.referral_code}`
    : '';

  const fetchData = async () => {
    if (!user) return;
    setLoading(true);

    const [referralsRes, balanceRes, commissionsRes, payoutsRes] = await Promise.all([
      supabase
        .from('referrals')
        .select('*')
        .eq('referrer_id', user.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('referral_balances')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle(),
      supabase
        .from('commissions')
        .select('*')
        .eq('referrer_id', user.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('payouts')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false }),
    ]);

    let enrichedReferrals: any[] = [];
    if (referralsRes.data && referralsRes.data.length > 0) {
      const userIds = referralsRes.data.map((r: any) => r.referred_user_id);
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, full_name, email')
        .in('user_id', userIds);
      
      const profileMap: Record<string, any> = {};
      (profiles || []).forEach((p: any) => { profileMap[p.user_id] = p; });
      
      enrichedReferrals = referralsRes.data.map((r: any) => ({
        ...r,
        referred_profile: profileMap[r.referred_user_id] || null,
      }));
    }

    setReferrals(enrichedReferrals);
    if (balanceRes.data) {
      setBalance({
        total_earned: Number(balanceRes.data.total_earned) || 0,
        available_balance: Number(balanceRes.data.available_balance) || 0,
        total_withdrawn: Number(balanceRes.data.total_withdrawn) || 0,
        total_credits_used: Number(balanceRes.data.total_credits_used) || 0,
      });
    }
    if (commissionsRes.data) setCommissions(commissionsRes.data as Commission[]);
    if (payoutsRes.data) setPayouts(payoutsRes.data as Payout[]);

    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, [user]);

  const requestPayout = async (amount: number, type: 'withdrawal' | 'credit') => {
    if (!user) return { error: 'Not authenticated' };
    if (amount > balance.available_balance) return { error: 'Insufficient balance' };

    const { error } = await supabase.from('payouts').insert({
      user_id: user.id,
      amount,
      type,
    });

    if (!error) await fetchData();
    return { error: error?.message };
  };

  const totalReferrals = referrals.length;
  const registeredReferrals = referrals.filter(r => r.status === 'registered').length;
  const paidReferrals = referrals.filter(r => r.status === 'paid').length;

  return {
    referrals,
    balance,
    commissions,
    payouts,
    loading,
    referralLink,
    referralCode: profile?.referral_code || '',
    totalReferrals,
    registeredReferrals,
    paidReferrals,
    requestPayout,
    refetch: fetchData,
  };
}
