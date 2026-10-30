-- Additive decision history. Existing leave requests remain unchanged.
CREATE TABLE IF NOT EXISTS public.leave_decision_policies (
  leave_request_id uuid PRIMARY KEY REFERENCES public.leave_requests(id),
  policy_snapshot jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.leave_decision_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  leave_request_id uuid NOT NULL REFERENCES public.leave_requests(id),
  actor_employee_id uuid NOT NULL REFERENCES public.employees(id),
  idempotency_key uuid NOT NULL,
  action text NOT NULL CHECK (action IN ('endorse', 'approve', 'reject')),
  step_id text NOT NULL,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (actor_employee_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS leave_decision_events_request_idx
  ON public.leave_decision_events (leave_request_id, created_at, id);
