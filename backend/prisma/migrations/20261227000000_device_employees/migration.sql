-- Record which employee is on which terminal. Additive only: no existing row is changed.

CREATE TABLE IF NOT EXISTS public.device_employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id uuid NOT NULL REFERENCES public.biometric_devices(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  pin text NOT NULL,
  state text NOT NULL CHECK (state IN ('adding', 'added', 'removing', 'removed', 'failed')),
  -- The command whose answer decides the next state.
  command_id bigint,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (device_id, employee_id)
);

CREATE INDEX IF NOT EXISTS idx_device_employees_command ON public.device_employees (command_id);

-- Only the API reads this table; no policy means no direct database access.
ALTER TABLE public.device_employees ENABLE ROW LEVEL SECURITY;

-- The error code a terminal returned for a command.
ALTER TABLE public.biometric_device_commands ADD COLUMN IF NOT EXISTS return_code integer;
