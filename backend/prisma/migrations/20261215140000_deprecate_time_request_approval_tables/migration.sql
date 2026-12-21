DO $$
BEGIN
  IF to_regclass('public.time_request_approval_groups') IS NOT NULL THEN
    COMMENT ON TABLE public.time_request_approval_groups IS
      'DEPRECATED: replaced by approval_flows and approval_flow_assignments. No longer read or written; kept for history.';
  END IF;

  IF to_regclass('public.time_request_approval_progress') IS NOT NULL THEN
    COMMENT ON TABLE public.time_request_approval_progress IS
      'DEPRECATED: replaced by approval_instances. No longer read or written; kept for history.';
  END IF;
END $$;
