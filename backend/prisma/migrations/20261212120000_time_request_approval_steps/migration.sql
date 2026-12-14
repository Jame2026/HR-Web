ALTER TABLE public.time_request_approval_groups ADD COLUMN IF NOT EXISTS steps jsonb;
ALTER TABLE public.time_request_approval_progress ADD COLUMN IF NOT EXISTS workflow jsonb;
