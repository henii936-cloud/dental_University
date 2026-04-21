
-- Add referral_code to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS referral_code TEXT UNIQUE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS referred_by UUID;

-- Generate referral codes for existing profiles
UPDATE public.profiles SET referral_code = UPPER(SUBSTR(MD5(user_id::text || id::text), 1, 8)) WHERE referral_code IS NULL;

-- Create function to auto-generate referral code on profile insert
CREATE OR REPLACE FUNCTION public.generate_referral_code()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.referral_code IS NULL THEN
    NEW.referral_code := UPPER(SUBSTR(MD5(NEW.user_id::text || gen_random_uuid()::text), 1, 8));
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER set_referral_code
BEFORE INSERT ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.generate_referral_code();

-- Referrals table
CREATE TABLE public.referrals (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  referrer_id UUID NOT NULL,
  referred_user_id UUID NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'registered',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  CONSTRAINT no_self_referral CHECK (referrer_id != referred_user_id)
);

ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own referrals" ON public.referrals FOR SELECT USING (auth.uid() = referrer_id OR auth.uid() = referred_user_id);
CREATE POLICY "Admins can manage all referrals" ON public.referrals FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "System can insert referrals" ON public.referrals FOR INSERT WITH CHECK (auth.uid() = referred_user_id);

CREATE INDEX idx_referrals_referrer ON public.referrals(referrer_id);
CREATE INDEX idx_referrals_referred ON public.referrals(referred_user_id);

-- Commissions table
CREATE TABLE public.commissions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  referral_id UUID NOT NULL REFERENCES public.referrals(id) ON DELETE CASCADE,
  referrer_id UUID NOT NULL,
  payment_id UUID NOT NULL REFERENCES public.payments(id) ON DELETE CASCADE,
  amount NUMERIC NOT NULL DEFAULT 0,
  commission_rate NUMERIC NOT NULL DEFAULT 0.20,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.commissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own commissions" ON public.commissions FOR SELECT USING (auth.uid() = referrer_id);
CREATE POLICY "Admins can manage all commissions" ON public.commissions FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX idx_commissions_referrer ON public.commissions(referrer_id);

-- Referral balances table
CREATE TABLE public.referral_balances (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE,
  total_earned NUMERIC NOT NULL DEFAULT 0,
  available_balance NUMERIC NOT NULL DEFAULT 0,
  total_withdrawn NUMERIC NOT NULL DEFAULT 0,
  total_credits_used NUMERIC NOT NULL DEFAULT 0,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.referral_balances ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own balance" ON public.referral_balances FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins can manage all balances" ON public.referral_balances FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));

-- Payouts table
CREATE TABLE public.payouts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  amount NUMERIC NOT NULL,
  type TEXT NOT NULL DEFAULT 'withdrawal',
  status TEXT NOT NULL DEFAULT 'pending',
  admin_notes TEXT,
  reviewed_by UUID,
  reviewed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.payouts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own payouts" ON public.payouts FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can request payouts" ON public.payouts FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins can manage all payouts" ON public.payouts FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX idx_payouts_user ON public.payouts(user_id);

-- Function to process commission when payment is approved
CREATE OR REPLACE FUNCTION public.process_referral_commission()
RETURNS TRIGGER AS $$
DECLARE
  v_referral RECORD;
  v_commission_amount NUMERIC;
  v_commission_rate NUMERIC := 0.20;
BEGIN
  -- Only process when payment status changes to 'approved'
  IF NEW.status = 'approved' AND (OLD.status IS NULL OR OLD.status != 'approved') THEN
    -- Find if the paying user was referred
    SELECT * INTO v_referral FROM public.referrals WHERE referred_user_id = NEW.user_id;
    
    IF FOUND THEN
      -- Update referral status to paid if still registered
      UPDATE public.referrals SET status = 'paid', updated_at = now() WHERE id = v_referral.id AND status = 'registered';
      
      -- Calculate commission
      v_commission_amount := NEW.amount * v_commission_rate;
      
      -- Insert commission record
      INSERT INTO public.commissions (referral_id, referrer_id, payment_id, amount, commission_rate)
      VALUES (v_referral.id, v_referral.referrer_id, NEW.id, v_commission_amount, v_commission_rate);
      
      -- Update referrer balance
      INSERT INTO public.referral_balances (user_id, total_earned, available_balance)
      VALUES (v_referral.referrer_id, v_commission_amount, v_commission_amount)
      ON CONFLICT (user_id) DO UPDATE SET
        total_earned = referral_balances.total_earned + v_commission_amount,
        available_balance = referral_balances.available_balance + v_commission_amount,
        updated_at = now();
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER process_referral_on_payment_approval
AFTER UPDATE ON public.payments
FOR EACH ROW
EXECUTE FUNCTION public.process_referral_commission();

-- Timestamp triggers
CREATE TRIGGER update_referrals_updated_at BEFORE UPDATE ON public.referrals FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_payouts_updated_at BEFORE UPDATE ON public.payouts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
