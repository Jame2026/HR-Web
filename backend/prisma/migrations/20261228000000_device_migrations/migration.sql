-- Copying users and fingerprint templates from one terminal to another.
-- Additive only: two new tables and three nullable columns on the command queue.

CREATE TABLE IF NOT EXISTS public.device_migration_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_device_id uuid NOT NULL REFERENCES public.biometric_devices(id) ON DELETE CASCADE,
  target_device_id uuid NOT NULL REFERENCES public.biometric_devices(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'collecting'
    CHECK (status IN ('collecting', 'sending', 'completed', 'partial', 'failed', 'cancelled', 'expired')),
  actor_name text NOT NULL,
  actor_role text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  expires_at timestamptz NOT NULL,
  CHECK (source_device_id <> target_device_id)
);

-- One active run per source terminal and per target terminal.
CREATE UNIQUE INDEX IF NOT EXISTS uq_device_migration_runs_active_source
  ON public.device_migration_runs (source_device_id) WHERE status IN ('collecting', 'sending');
CREATE UNIQUE INDEX IF NOT EXISTS uq_device_migration_runs_active_target
  ON public.device_migration_runs (target_device_id) WHERE status IN ('collecting', 'sending');

CREATE TABLE IF NOT EXISTS public.device_migration_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES public.device_migration_runs(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  pin text NOT NULL CHECK (pin ~ '^[0-9]{1,14}$'),
  status text NOT NULL DEFAULT 'collecting'
    CHECK (status IN ('collecting', 'sending', 'completed', 'partial', 'failed', 'cancelled', 'expired')),
  error text,
  -- AES-256-GCM, never plaintext. Gone once the item is final.
  payload text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (run_id, employee_id),
  UNIQUE (run_id, pin),
  CONSTRAINT device_migration_items_payload_purged CHECK (payload IS NULL OR status IN ('collecting', 'sending'))
);

-- A migration command stores only its step; the line is built from the item when it is delivered.
ALTER TABLE public.biometric_device_commands
  ADD COLUMN IF NOT EXISTS migration_item_id uuid REFERENCES public.device_migration_items(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS migration_step text CHECK (migration_step IN ('query_user', 'query_fp', 'update_user', 'update_fp')),
  ADD COLUMN IF NOT EXISTS finger_id smallint CHECK (finger_id BETWEEN 0 AND 9);

ALTER TABLE public.biometric_device_commands
  ADD CONSTRAINT biometric_device_commands_migration_shape CHECK (
    (migration_item_id IS NULL) = (migration_step IS NULL)
    AND (migration_step IS NULL OR command = migration_step)
    AND (finger_id IS NOT NULL) = (migration_step IS NOT DISTINCT FROM 'update_fp')
  );

CREATE INDEX IF NOT EXISTS idx_biometric_device_commands_migration_item
  ON public.biometric_device_commands (migration_item_id);

-- Only the API reads these tables; no policy means no direct database access.
ALTER TABLE public.device_migration_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_migration_items ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  api_role text;
BEGIN
  FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
      EXECUTE format('REVOKE ALL ON public.device_migration_runs, public.device_migration_items FROM %I', api_role);
    END IF;
  END LOOP;
END $$;
