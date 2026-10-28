-- Create holiday_types table
CREATE TABLE IF NOT EXISTS public.holiday_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  remark TEXT DEFAULT '',
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

ALTER TABLE public.holiday_types ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "holiday_types_select" ON public.holiday_types;
CREATE POLICY "holiday_types_select" ON public.holiday_types FOR SELECT TO public USING (deleted_at IS NULL);

DROP POLICY IF EXISTS "holiday_types_insert" ON public.holiday_types;
CREATE POLICY "holiday_types_insert" ON public.holiday_types FOR INSERT TO public WITH CHECK (true);

DROP POLICY IF EXISTS "holiday_types_update" ON public.holiday_types;
CREATE POLICY "holiday_types_update" ON public.holiday_types FOR UPDATE TO public USING (true);

DROP POLICY IF EXISTS "holiday_types_delete" ON public.holiday_types;
CREATE POLICY "holiday_types_delete" ON public.holiday_types FOR DELETE TO public USING (true);

-- Seed default Cambodia holiday types
INSERT INTO public.holiday_types (code, name, remark, is_default)
VALUES
  ('FTC', 'Funan Techo Canal (ព្រែកជីកហ្វូណនតេជោ)', 'ព្រែកជីកហ្វូណនតេជោ', true),
  ('NYD', 'New Year''s Day', 'Celebrates the beginning of the Gregorian New Year', true),
  ('RPC', 'Royal Ploughing Ceremony', 'This national holiday corresponds to the start of the planting season.', true),
  ('NDR', 'National Day of Remembrance', 'This national holiday was established to commemorate the mass killings during the Cambodian...', true),
  ('QMB', 'Queen Mother''s Birthday', 'This national holiday was established to celebrate the birthday of Queen Mother Norodom Monineath...', true),
  ('CD', 'Constitution Day', 'This national holiday was established to celebrate the signing of the Cambodian constitution by...', true),
  ('PB', 'Pchum Ben', 'This national holiday was established for buddhist to pay their respects to deceased relatives by...', true),
  ('CDKF', 'Commemoration Day of King''s Father', 'This national holiday for Commemoration Day to the Royal Soul of His Majesty Preah Bat Samdech...', true),
  ('VGD', 'Victory over Genocide Day', 'This national holiday was established to commemorate the end of the Khmer Rouge regime in 1979', true),
  ('MB', 'Meak Bochea', 'This national holiday was established to commemorate the spontaneous gathering of monks to listen...', true),
  ('IWD', 'International Women''s Day', 'This national holiday was established to commemorate the brave history of women around the world', true),
  ('KNY', 'Khmer New Year', 'This national holiday was established to celebrate the New Year in Cambodia. The holiday lasts for...', true),
  ('VB', 'Visak Bochea', 'This national holiday was established as a Buddhist observance commemorating the birth...', true)
ON CONFLICT (code) DO NOTHING;
