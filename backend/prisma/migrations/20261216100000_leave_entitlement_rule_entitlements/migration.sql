ALTER TABLE public.leave_entitlement_rules
  ADD COLUMN IF NOT EXISTS entitlements jsonb NOT NULL DEFAULT '[]'::jsonb;
