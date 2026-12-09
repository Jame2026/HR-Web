BEGIN;
CREATE TABLE public.it_asset_assignments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    asset_id uuid NOT NULL REFERENCES public.it_assets(id) ON DELETE RESTRICT,
    employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
    assigned_at date,
    assign_note text,
    returned_at date,
    return_note text,
    assignment_event_id uuid UNIQUE REFERENCES public.audit_logs(id) ON DELETE SET NULL,
    return_event_id uuid UNIQUE REFERENCES public.audit_logs(id) ON DELETE SET NULL,
    assignment_deleted boolean NOT NULL DEFAULT false,
    return_deleted boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT it_asset_assignments_date_order
        CHECK (assigned_at IS NULL OR returned_at IS NULL OR returned_at >= assigned_at)
);
CREATE INDEX it_asset_assignments_asset_id_assigned_at_idx ON public.it_asset_assignments(asset_id, assigned_at);
CREATE INDEX it_asset_assignments_employee_id_returned_at_idx ON public.it_asset_assignments(employee_id, returned_at);
CREATE UNIQUE INDEX it_asset_assignments_one_open_per_asset
    ON public.it_asset_assignments(asset_id) WHERE returned_at IS NULL AND NOT assignment_deleted;
ALTER TABLE public.it_asset_assignments ENABLE ROW LEVEL SECURITY;
COMMIT;
