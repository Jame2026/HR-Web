-- Allow 'recorded' status for leaves created directly by a global administrator without an approval flow.
ALTER TABLE public.leave_requests DROP CONSTRAINT IF EXISTS leave_requests_status_check;
ALTER TABLE public.leave_requests ADD CONSTRAINT leave_requests_status_check
  CHECK (status IN ('pending', 'approved', 'recorded', 'rejected', 'cancelled'));
