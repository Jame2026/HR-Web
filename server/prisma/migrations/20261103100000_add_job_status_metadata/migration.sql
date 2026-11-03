ALTER TABLE public.job_statuses
  ADD COLUMN IF NOT EXISTS code text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS color text NOT NULL DEFAULT '#3b82f6',
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active';

UPDATE public.job_statuses
SET code = regexp_replace(lower(trim(name)), '[^a-z0-9]+', '_', 'g')
WHERE code = '';
