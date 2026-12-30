-- Turn a terminal off and on by hand. Additive only: existing devices stay on and existing punches are unchanged.

-- Set while a user has the device turned off.
ALTER TABLE public.biometric_devices ADD COLUMN IF NOT EXISTS disabled_at timestamptz;

-- Why a stored punch was deliberately not counted as attendance.
ALTER TABLE public.biometric_raw_logs ADD COLUMN IF NOT EXISTS rejected_reason text;
