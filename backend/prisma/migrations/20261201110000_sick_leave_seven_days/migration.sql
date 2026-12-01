-- Sick leave is 7 days a year. The original seed set it to 14, and the frontend
-- fell back to 30 when no policy row existed, so the entitlement disagreed with
-- policy in three places. This aligns the stored policy with the 7-day rule.
UPDATE public.leave_type_policies
   SET default_days = 7, updated_at = now()
 WHERE type = 'sick';

INSERT INTO public.leave_type_policies (type, default_days)
VALUES ('sick', 7)
ON CONFLICT (type) DO NOTHING;
