ALTER TABLE public.approval_flow_assignments
  DROP CONSTRAINT approval_flow_assignments_module_check,
  ADD CONSTRAINT approval_flow_assignments_module_check
    CHECK (module ~ '^[a-z][a-z0-9_]{0,59}$');

ALTER TABLE public.approval_instances
  DROP CONSTRAINT approval_instances_module_check,
  ADD CONSTRAINT approval_instances_module_check
    CHECK (module ~ '^[a-z][a-z0-9_]{0,59}$');
