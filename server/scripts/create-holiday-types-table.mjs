import { PrismaClient } from "@prisma/client";
import dotenv from "dotenv";
dotenv.config();

const prisma = new PrismaClient();

async function main() {
  console.log("Checking and creating holiday_types table in Supabase PostgreSQL...");

  await prisma.$executeRawUnsafe(`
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
  `);

  await prisma.$executeRawUnsafe(`
    ALTER TABLE public.holiday_types ENABLE ROW LEVEL SECURITY;
  `);

  const policyStatements = [
    `GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.holiday_types TO authenticated`,
    `CREATE OR REPLACE FUNCTION public.can_manage_holiday_types()
      RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE AS $$
        SELECT COALESCE(
          lower(auth.jwt() ->> 'email') = 'admin@hrmops.com'
          OR public.is_super_admin()
          OR EXISTS (
          SELECT 1 FROM public.user_role_assignments ura
          JOIN public.app_roles ar ON ar.id = ura.role_id
          WHERE (ura.user_id = auth.uid() OR lower(ura.email) = lower(auth.jwt() ->> 'email'))
            AND ura.deleted_at IS NULL
            AND (
              ar.is_admin
              OR '*' = ANY(ar.allowed_modules)
              OR 'leave-calendar' = ANY(ar.allowed_modules)
            )
          ), false)
      $$`,
    `GRANT EXECUTE ON FUNCTION public.can_manage_holiday_types() TO authenticated`,
    `DROP POLICY IF EXISTS "holiday_types_select" ON public.holiday_types`,
    `CREATE POLICY "holiday_types_select" ON public.holiday_types FOR SELECT TO authenticated USING (deleted_at IS NULL OR public.can_manage_holiday_types())`,
    `DROP POLICY IF EXISTS "holiday_types_insert" ON public.holiday_types`,
    `CREATE POLICY "holiday_types_insert" ON public.holiday_types FOR INSERT TO authenticated WITH CHECK (deleted_at IS NULL AND public.can_manage_holiday_types())`,
    `DROP POLICY IF EXISTS "holiday_types_update" ON public.holiday_types`,
    `CREATE POLICY "holiday_types_update" ON public.holiday_types FOR UPDATE TO authenticated USING (deleted_at IS NULL AND public.can_manage_holiday_types()) WITH CHECK (public.can_manage_holiday_types())`,
    `DROP POLICY IF EXISTS "holiday_types_delete" ON public.holiday_types`,
    `CREATE POLICY "holiday_types_delete" ON public.holiday_types FOR DELETE TO authenticated USING (public.can_manage_holiday_types())`,
  ];
  for (const statement of policyStatements) {
    await prisma.$executeRawUnsafe(statement);
  }

  // Seed default Cambodia holiday types matching screenshot
  await prisma.$executeRawUnsafe(`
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
    ON CONFLICT (code) DO UPDATE SET
      name = EXCLUDED.name,
      remark = EXCLUDED.remark,
      updated_at = now();
  `);

  const rows = await prisma.$queryRawUnsafe(`
    SELECT id, code, name, remark FROM public.holiday_types WHERE deleted_at IS NULL ORDER BY created_at;
  `);

  console.log("Successfully created and verified holiday_types table!");
  console.log(`Found ${rows.length} rows.`);

  await prisma.$disconnect();
}

main().catch((err) => {
  console.error("Migration error:", err);
  process.exit(1);
});
