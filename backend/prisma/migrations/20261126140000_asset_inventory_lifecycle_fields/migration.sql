ALTER TABLE public.it_assets
  ADD COLUMN IF NOT EXISTS use_for TEXT,
  ADD COLUMN IF NOT EXISTS lifecycle_years INTEGER,
  ADD COLUMN IF NOT EXISTS vendor_supplier TEXT,
  ADD COLUMN IF NOT EXISTS warranty_years INTEGER,
  ADD COLUMN IF NOT EXISTS warranty_from DATE,
  ADD COLUMN IF NOT EXISTS warranty_to DATE,
  ADD CONSTRAINT it_assets_lifecycle_years_check CHECK (lifecycle_years BETWEEN 0 AND 200),
  ADD CONSTRAINT it_assets_warranty_years_check CHECK (warranty_years BETWEEN 0 AND 100),
  ADD CONSTRAINT it_assets_warranty_dates_check CHECK (warranty_to >= warranty_from);
