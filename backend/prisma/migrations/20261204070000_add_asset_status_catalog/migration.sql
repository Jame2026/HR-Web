CREATE TABLE public.it_asset_statuses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(100) NOT NULL,
  system_state varchar(20) NOT NULL CHECK (system_state IN ('inventory', 'active', 'maintenance', 'retired')),
  color varchar(20) NOT NULL CHECK (color IN ('blue', 'green', 'amber', 'red', 'purple', 'slate') OR color ~ '^#[0-9a-fA-F]{6}$'),
  is_active boolean NOT NULL DEFAULT true,
  is_system boolean NOT NULL DEFAULT false,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT it_asset_statuses_assigned_system_only CHECK (system_state <> 'active' OR is_system),
  CONSTRAINT it_asset_statuses_system_active CHECK (NOT is_system OR is_active)
);
CREATE UNIQUE INDEX it_asset_statuses_name_unique ON public.it_asset_statuses (lower(name));
CREATE UNIQUE INDEX it_asset_statuses_system_state_unique ON public.it_asset_statuses (system_state) WHERE is_system;
INSERT INTO public.it_asset_statuses (id, name, system_state, color, is_system) VALUES
 ('00000000-0000-4000-8000-000000000001', 'In Stock', 'inventory', 'blue', true),
 ('00000000-0000-4000-8000-000000000002', 'Assigned', 'active', 'green', true),
 ('00000000-0000-4000-8000-000000000003', 'Under Repair', 'maintenance', 'amber', true),
 ('00000000-0000-4000-8000-000000000004', 'Retired / Decommissioned', 'retired', 'red', true);
ALTER TABLE public.it_assets ADD COLUMN asset_status_id uuid REFERENCES public.it_asset_statuses(id) ON DELETE RESTRICT;
CREATE INDEX it_assets_asset_status_id_idx ON public.it_assets (asset_status_id);
UPDATE public.it_assets a SET asset_status_id = s.id
FROM public.it_asset_statuses s WHERE s.is_system AND s.system_state = a.status;
ALTER TABLE public.it_asset_statuses ENABLE ROW LEVEL SECURITY;
