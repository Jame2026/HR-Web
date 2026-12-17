BEGIN;

SELECT pg_advisory_xact_lock(hashtextextended('approval_module_storage', 0));

CREATE TABLE public.approval_modules (
  code text PRIMARY KEY CHECK (code ~ '^[a-z][a-z0-9_]{0,59}$'),
  name text NOT NULL,
  is_registered boolean NOT NULL DEFAULT true
);

ALTER TABLE public.approval_modules ENABLE ROW LEVEL SECURITY;

INSERT INTO public.approval_modules (code, name)
VALUES ('time_request', 'Time Request'), ('leave', 'Leave Request');

WITH registrations AS (
  SELECT substr(key, length('approval_flow_module:') + 1) AS code, value
  FROM public.system_settings
  WHERE starts_with(key, 'approval_flow_module:')
)
INSERT INTO public.approval_modules (code, name, is_registered)
SELECT registrations.code,
       coalesce(nullif(btrim(registrations.value), ''), defaults.name, registrations.code),
       registrations.value IS NOT NULL
FROM registrations
LEFT JOIN public.approval_modules AS defaults ON defaults.code = registrations.code
WHERE registrations.code ~ '^[a-z][a-z0-9_]{0,59}$'
  AND registrations.value IS DISTINCT FROM ''
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, is_registered = EXCLUDED.is_registered;

COMMIT;
