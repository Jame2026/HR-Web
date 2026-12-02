-- Repair migration for databases whose schema drifted behind the Prisma schema.
--
-- Production logged:
--   "The column `employee_movements.application_status` does not exist in the current database."
--   (movement application worker, and GET /it/management-data + /it/assets/mine returning 500)
--
-- Those columns are declared by earlier migrations:
--   20261118093000_employee_movement_application  -> employee_movements.application_*
--   20261128100000_asset_brand_model_and_specs    -> it_assets.brand / branch_model / specs
-- but some databases have those migrations recorded as applied without the columns existing
-- (they were created with `prisma db push` and later bookkept with `migrate resolve`).
--
-- Everything here is idempotent: it is a no-op on a database that already has the columns,
-- so it is safe on every environment.

ALTER TABLE public.employee_movements
    ADD COLUMN IF NOT EXISTS employee_delta jsonb,
    ADD COLUMN IF NOT EXISTS application_status text,
    ADD COLUMN IF NOT EXISTS application_error text,
    ADD COLUMN IF NOT EXISTS applied_at timestamptz(6),
    ADD COLUMN IF NOT EXISTS authorized_by uuid;

-- Postgres has no ADD CONSTRAINT IF NOT EXISTS, so guard the check with a duplicate_object catch.
DO $$
BEGIN
    ALTER TABLE public.employee_movements
        ADD CONSTRAINT employee_movements_application_status_check
        CHECK (application_status IS NULL OR application_status IN ('pending', 'applied', 'blocked'));
EXCEPTION
    WHEN duplicate_object THEN NULL;
END
$$;

CREATE INDEX IF NOT EXISTS idx_employee_movements_due
    ON public.employee_movements (application_status, effective_date);

ALTER TABLE public.it_assets
    ADD COLUMN IF NOT EXISTS brand text,
    ADD COLUMN IF NOT EXISTS branch_model text,
    ADD COLUMN IF NOT EXISTS specs text;
