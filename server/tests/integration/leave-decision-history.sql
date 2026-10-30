-- Run against an isolated database after creating the prerequisite employee and
-- leave tables and applying the decision-history migration. All rows roll back.
BEGIN;
INSERT INTO public.employees (id) VALUES ('00000000-0000-4000-8000-000000000001');
INSERT INTO public.leave_requests (id) VALUES ('00000000-0000-4000-8000-000000000002');
INSERT INTO public.leave_decision_policies (leave_request_id, policy_snapshot)
VALUES ('00000000-0000-4000-8000-000000000002', '{"steps":[]}');
INSERT INTO public.leave_decision_events (leave_request_id, actor_employee_id, idempotency_key, action, step_id)
VALUES ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'endorse', 'first');

DO $$
BEGIN
  BEGIN
    INSERT INTO public.leave_decision_events (leave_request_id, actor_employee_id, idempotency_key, action, step_id)
    VALUES ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'endorse', 'first');
    RAISE EXCEPTION 'duplicate idempotency key was accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO public.leave_decision_events (leave_request_id, actor_employee_id, idempotency_key, action, step_id)
    VALUES ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000004', 'invalid', 'first');
    RAISE EXCEPTION 'invalid decision was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO public.leave_decision_events (leave_request_id, actor_employee_id, idempotency_key, action, step_id)
    VALUES ('00000000-0000-4000-8000-000000000099', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000005', 'approve', 'first');
    RAISE EXCEPTION 'unknown request was accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
END $$;
ROLLBACK;
