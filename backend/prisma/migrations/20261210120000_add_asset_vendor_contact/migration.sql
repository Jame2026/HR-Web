-- Vendor contact details recorded per asset.
ALTER TABLE "public"."it_assets"
    ADD COLUMN IF NOT EXISTS "vendor_phone" VARCHAR(40),
    ADD COLUMN IF NOT EXISTS "vendor_telegram" VARCHAR(32);
