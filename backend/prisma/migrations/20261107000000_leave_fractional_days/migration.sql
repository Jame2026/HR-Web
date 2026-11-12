-- Preserve existing whole-day values while allowing hourly and half-day leave.
ALTER TABLE public.leave_requests
  ALTER COLUMN days TYPE double precision USING days::double precision;

ALTER TABLE public.leave_requests
  ADD COLUMN period text NOT NULL DEFAULT 'daily',
  ADD COLUMN start_minute integer,
  ADD COLUMN end_minute integer;
