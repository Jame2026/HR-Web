-- Annual leave year-end carry-forward.
--
-- The AL policy accrues 1.5 days per month and lets up to 6 unused days follow
-- the employee into the next year. Until now nothing persisted at year end: the
-- client recomputed the carry on every render. This table is the record the
-- rollover writes; `carried_in` for year Y is the row whose to_year = Y (i.e.
-- from_year = Y - 1).
--
-- day columns are NUMERIC(5,1): the whole policy works in 0.5 steps, so one
-- decimal is exact and avoids the float drift that double precision produces
-- when 4.5 + 18 - 20 is summed repeatedly.

CREATE TABLE IF NOT EXISTS public.al_carry_forwards (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id      uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  from_year        integer NOT NULL CHECK (from_year BETWEEN 1900 AND 2999),
  to_year          integer NOT NULL CHECK (to_year = from_year + 1),
  year_end_balance numeric(5,1) NOT NULL,
  carried_days     numeric(5,1) NOT NULL,
  forfeited_days   numeric(5,1) NOT NULL,
  processed_at     timestamptz(6) NOT NULL DEFAULT now(),
  processed_by     text,
  CONSTRAINT al_carry_forwards_employee_year_key UNIQUE (employee_id, from_year),
  CONSTRAINT al_carry_forwards_carried_range CHECK (carried_days >= 0 AND carried_days <= 6),
  CONSTRAINT al_carry_forwards_forfeited_non_negative CHECK (forfeited_days >= 0),
  CONSTRAINT al_carry_forwards_balance_half_steps CHECK (
    year_end_balance * 2 = round(year_end_balance * 2)
    AND carried_days * 2 = round(carried_days * 2)
    AND forfeited_days * 2 = round(forfeited_days * 2)
  )
);

CREATE INDEX IF NOT EXISTS al_carry_forwards_to_year_idx
  ON public.al_carry_forwards (to_year, employee_id);

COMMENT ON TABLE public.al_carry_forwards IS
  'One row per employee per completed leave year. carried_days becomes carried_in for to_year.';

-- Probation: the back-filled months need a confirmation date. hiring_status is
-- free text (Exit Settings owns the status list), so the date is stored here
-- instead of being inferred from the label. Everyone who is not currently on
-- probation is treated as confirmed from their joining date, which preserves the
-- "auto-confirmed" behaviour for existing records.
ALTER TABLE public.employees
  ADD COLUMN IF NOT EXISTS al_confirmed_at date;

UPDATE public.employees
   SET al_confirmed_at = COALESCE(start_date, join_date)
 WHERE al_confirmed_at IS NULL
   AND COALESCE(hiring_status, '') NOT ILIKE '%probation%';

COMMENT ON COLUMN public.employees.al_confirmed_at IS
  'Date the employee passed probation and annual leave accrual began. NULL while on probation.';
