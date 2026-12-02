-- Preserve the existing generic audit actions and allow the lifecycle labels
-- used by the IT asset service and its append-only record corrections.
BEGIN;
ALTER TABLE public.audit_logs DROP CONSTRAINT IF EXISTS audit_logs_action_check;
ALTER TABLE public.audit_logs ADD CONSTRAINT audit_logs_action_check CHECK (
  action = ANY (ARRAY['created', 'updated', 'approved', 'rejected', 'deleted', 'processed', 'cancelled'])
  OR (module = 'it' AND action = ANY (ARRAY[
    'Created', 'Assigned', 'Returned', 'Updated', 'Maintenance', 'Status Change',
    'Deleted', 'Record Updated', 'Record Deleted'
  ]))
);
COMMIT;
