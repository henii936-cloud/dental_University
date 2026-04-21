
-- Add fraud prevention columns to referrals
ALTER TABLE public.referrals
  ADD COLUMN IF NOT EXISTS ip_address text,
  ADD COLUMN IF NOT EXISTS device_fingerprint text,
  ADD COLUMN IF NOT EXISTS expires_at timestamp with time zone DEFAULT (now() + interval '30 days'),
  ADD COLUMN IF NOT EXISTS fraud_flags jsonb DEFAULT '[]'::jsonb;

-- Add registration IP to profiles for cross-referencing
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS registration_ip text;

-- Create fraud check function
CREATE OR REPLACE FUNCTION public.check_referral_fraud(
  p_referrer_id uuid,
  p_referred_user_id uuid,
  p_ip_address text,
  p_device_fingerprint text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_flags jsonb := '[]'::jsonb;
  v_referrer_ip text;
  v_same_ip_count integer;
BEGIN
  -- Check 1: Self-referral
  IF p_referrer_id = p_referred_user_id THEN
    v_flags := v_flags || '["self_referral"]'::jsonb;
  END IF;

  -- Check 2: Same IP as referrer
  SELECT registration_ip INTO v_referrer_ip FROM profiles WHERE user_id = p_referrer_id;
  IF v_referrer_ip IS NOT NULL AND v_referrer_ip = p_ip_address THEN
    v_flags := v_flags || '["same_ip_as_referrer"]'::jsonb;
  END IF;

  -- Check 3: Too many referrals from same IP (more than 3)
  SELECT COUNT(*) INTO v_same_ip_count
  FROM referrals
  WHERE ip_address = p_ip_address AND p_ip_address IS NOT NULL;
  IF v_same_ip_count >= 3 THEN
    v_flags := v_flags || '["excessive_same_ip_referrals"]'::jsonb;
  END IF;

  -- Check 4: Same device fingerprint used by referrer
  IF p_device_fingerprint IS NOT NULL THEN
    IF EXISTS (
      SELECT 1 FROM referrals
      WHERE referrer_id = p_referrer_id
        AND device_fingerprint = p_device_fingerprint
        AND referred_user_id != p_referred_user_id
    ) THEN
      v_flags := v_flags || '["duplicate_device"]'::jsonb;
    END IF;
  END IF;

  RETURN v_flags;
END;
$$;

-- Update commission trigger to skip expired or flagged referrals
CREATE OR REPLACE FUNCTION public.process_referral_commission()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_referral RECORD;
  v_commission_amount NUMERIC;
  v_commission_rate NUMERIC := 0.20;
BEGIN
  IF NEW.status = 'approved' AND (OLD.status IS NULL OR OLD.status != 'approved') THEN
    SELECT * INTO v_referral FROM public.referrals WHERE referred_user_id = NEW.user_id;
    
    IF FOUND THEN
      -- Skip if referral is expired
      IF v_referral.expires_at IS NOT NULL AND v_referral.expires_at < now() THEN
        RETURN NEW;
      END IF;

      -- Skip if fraud flags exist
      IF v_referral.fraud_flags IS NOT NULL AND jsonb_array_length(v_referral.fraud_flags) > 0 THEN
        RETURN NEW;
      END IF;

      UPDATE public.referrals SET status = 'paid', updated_at = now() WHERE id = v_referral.id AND status = 'registered';
      
      v_commission_amount := NEW.amount * v_commission_rate;
      
      INSERT INTO public.commissions (referral_id, referrer_id, payment_id, amount, commission_rate)
      VALUES (v_referral.id, v_referral.referrer_id, NEW.id, v_commission_amount, v_commission_rate);
      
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
$$;

-- Backfill expires_at for existing referrals
UPDATE public.referrals SET expires_at = created_at + interval '30 days' WHERE expires_at IS NULL;
