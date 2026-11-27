ALTER TABLE public.it_asset_approval_settings
  ADD COLUMN approval_mode VARCHAR(3) NOT NULL DEFAULT 'AND',
  ADD CONSTRAINT it_asset_approval_mode_valid CHECK (approval_mode IN ('AND', 'OR'));
