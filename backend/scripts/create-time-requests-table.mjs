import { PrismaClient } from "@prisma/client";
import dotenv from "dotenv";
dotenv.config();

const prisma = new PrismaClient();

/**
 * Manually create the request table, access policies, and indexes.
 */
async function main() {
  console.log("Checking and creating time_requests table in Supabase PostgreSQL...");

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS public.time_requests (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
      branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
      approver_id UUID REFERENCES public.employees(id) ON DELETE SET NULL,
      date DATE NOT NULL,
      request_type TEXT NOT NULL DEFAULT 'in',
      requested_time_in TIME,
      requested_time_out TIME,
      work_location_id UUID REFERENCES public.work_locations(id) ON DELETE SET NULL,
      reason TEXT NOT NULL,
      remark TEXT,
      attachment_url TEXT,
      attachment_name TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      approved_by UUID REFERENCES public.employees(id),
      approved_at TIMESTAMPTZ,
      rejection_reason TEXT,
      created_by UUID REFERENCES auth.users(id),
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      deleted_at TIMESTAMPTZ
    );
  `);

  await prisma.$executeRawUnsafe(`
    ALTER TABLE public.time_requests ENABLE ROW LEVEL SECURITY;
  `);

  const policyStatements = [
    String.raw`CREATE OR REPLACE FUNCTION public.can_create_time_requests()
      RETURNS boolean
      LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE
      AS $$
        SELECT auth.uid() IS NOT NULL AND (
          lower(auth.jwt() ->> 'email') = 'admin@hrmops.com'
          OR COALESCE((
            SELECT CASE
              WHEN ar.is_admin OR ar.name = 'Super Admin' THEN true
              WHEN ar.name ~* 'chair' THEN false
              WHEN ar.name ~* 'line\s*manager|supervisor'
                THEN 'attendance' = ANY(COALESCE(ar.allowed_modules, ARRAY[]::text[]))
              WHEN ar.name ~* 'employee|staff' AND ar.name !~* 'admin|manager' THEN false
              ELSE 'attendance' = ANY(COALESCE(ar.allowed_modules, ARRAY[]::text[]))
            END
            FROM public.user_role_assignments ura
            JOIN public.app_roles ar ON ar.id = ura.role_id
            WHERE (ura.user_id = auth.uid() OR lower(ura.email) = lower(auth.jwt() ->> 'email'))
              AND ura.deleted_at IS NULL
            ORDER BY ura.user_id NULLS LAST
            LIMIT 1
          ), false)
        );
      $$`,
    `REVOKE ALL ON FUNCTION public.can_create_time_requests() FROM PUBLIC`,
    `GRANT EXECUTE ON FUNCTION public.can_create_time_requests() TO authenticated`,
    `GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.time_requests TO authenticated`,
    `DROP POLICY IF EXISTS "time_requests_select" ON public.time_requests`,
    `CREATE POLICY "time_requests_select" ON public.time_requests
      FOR SELECT TO authenticated USING (deleted_at IS NULL)`,
    `DROP POLICY IF EXISTS "time_requests_insert" ON public.time_requests`,
    `CREATE POLICY "time_requests_insert" ON public.time_requests
      FOR INSERT TO authenticated WITH CHECK (deleted_at IS NULL AND public.can_create_time_requests())`,
    `DROP POLICY IF EXISTS "time_requests_update" ON public.time_requests`,
    `CREATE POLICY "time_requests_update" ON public.time_requests
      FOR UPDATE TO authenticated USING (deleted_at IS NULL) WITH CHECK (true)`,
    `DROP POLICY IF EXISTS "time_requests_delete" ON public.time_requests`,
    `CREATE POLICY "time_requests_delete" ON public.time_requests
      FOR DELETE TO authenticated USING (true)`,
    `CREATE INDEX IF NOT EXISTS idx_time_requests_employee_id ON public.time_requests(employee_id)`,
    `CREATE INDEX IF NOT EXISTS idx_time_requests_approver_id ON public.time_requests(approver_id)`,
    `CREATE INDEX IF NOT EXISTS idx_time_requests_branch_id ON public.time_requests(branch_id)`,
    `CREATE INDEX IF NOT EXISTS idx_time_requests_date ON public.time_requests(date)`,
    `CREATE INDEX IF NOT EXISTS idx_time_requests_status ON public.time_requests(status)`
  ];

  for (const statement of policyStatements) {
    await prisma.$executeRawUnsafe(statement);
  }

  await prisma.$executeRawUnsafe("NOTIFY pgrst, 'reload schema'");

  console.log("Successfully created time_requests table and configured RLS & indexes.");
}

/**
 * Run setup, report failures, and always disconnect Prisma.
 */
main()
  .catch((e) => {
    console.error("Error executing migration:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
