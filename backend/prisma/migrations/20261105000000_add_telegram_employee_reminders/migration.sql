ALTER TABLE public.employees
  ADD COLUMN IF NOT EXISTS telegram_username text,
  ADD COLUMN IF NOT EXISTS telegram_chat_id text;

CREATE INDEX IF NOT EXISTS employees_telegram_username_idx
  ON public.employees (lower(telegram_username)) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS employees_telegram_chat_id_unique_idx
  ON public.employees (telegram_chat_id) WHERE telegram_chat_id IS NOT NULL AND deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS public.telegram_reminder_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_key text NOT NULL UNIQUE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  reminder_type text NOT NULL CHECK (reminder_type IN ('check_in', 'check_out')),
  scheduled_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS telegram_reminder_deliveries_employee_scheduled_idx
  ON public.telegram_reminder_deliveries (employee_id, scheduled_at);

INSERT INTO public.system_settings (key, value, type)
VALUES ('telegram_notify_enabled', 'false', 'boolean')
ON CONFLICT (key) DO NOTHING;
