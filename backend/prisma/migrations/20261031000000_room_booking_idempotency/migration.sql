CREATE TABLE IF NOT EXISTS public.room_booking_idempotency (
  actor_employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  idempotency_key uuid NOT NULL,
  request_hash text NOT NULL,
  booking_id uuid NOT NULL REFERENCES public.room_bookings(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (actor_employee_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_room_booking_idempotency_created_at
  ON public.room_booking_idempotency (created_at);

ALTER TABLE public.room_booking_idempotency ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.room_booking_idempotency FROM anon, authenticated;
