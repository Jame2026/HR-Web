ALTER TABLE public.leave_types
  ADD COLUMN IF NOT EXISTS policy_config jsonb NOT NULL DEFAULT '{}'::jsonb;

UPDATE public.leave_types
SET policy_config = jsonb_build_object(
  'allow_negative_balance', false,
  'balance_type', 'annual',
  'allow_prorate', true,
  'excluded_entitlement_contract_types', jsonb_build_array(),
  'is_yearly_entitlement', true,
  'prorate_template', 'actual_calendar',
  'monthly_prorate_from_day', 1,
  'monthly_prorate_to_day', 31,
  'monthly_prorate_earning', 'monthly_entitle',
  'allow_carry_over', true,
  'max_carry_over_days', 6,
  'carry_over_min_balance', 0,
  'carry_over_expire_type', 'specific_month',
  'carry_over_expire_months', 3
)
WHERE upper(code) = 'AL'
  AND (policy_config IS NULL OR policy_config = '{}'::jsonb);
