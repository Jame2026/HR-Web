import { prisma } from '../config/database.js';

async function migrate() {
  console.log('Applying table creation for employee_types...');
  
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS public.employee_types (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      branch_id UUID REFERENCES public.branches(id) ON DELETE CASCADE,
      name VARCHAR(255) NOT NULL,
      remark TEXT,
      status VARCHAR(50) NOT NULL DEFAULT 'active',
      sort_order INT NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ(6) NOT NULL DEFAULT timezone('utc'::text, now()),
      updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT timezone('utc'::text, now()),
      deleted_at TIMESTAMPTZ(6)
    );
  `);

  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS idx_employee_types_branch_id ON public.employee_types (branch_id);`);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS idx_employee_types_sort_order ON public.employee_types (sort_order);`);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS idx_employee_types_status ON public.employee_types (status);`);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS idx_employee_types_deleted_at ON public.employee_types (deleted_at);`);

  // Enable RLS and policies if RLS is used
  try {
    await prisma.$executeRawUnsafe(`ALTER TABLE public.employee_types ENABLE ROW LEVEL SECURITY;`);
    await prisma.$executeRawUnsafe(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_policies WHERE tablename = 'employee_types' AND policyname = 'Allow read access to authenticated users for employee_types'
        ) THEN
          CREATE POLICY "Allow read access to authenticated users for employee_types" ON public.employee_types FOR SELECT TO authenticated USING (deleted_at IS NULL);
        END IF;
      END
      $$;
    `);
    await prisma.$executeRawUnsafe(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_policies WHERE tablename = 'employee_types' AND policyname = 'Allow all access to service_role for employee_types'
        ) THEN
          CREATE POLICY "Allow all access to service_role for employee_types" ON public.employee_types FOR ALL TO service_role USING (true) WITH CHECK (true);
        END IF;
      END
      $$;
    `);
  } catch (e: any) {
    console.log('RLS setup note:', e.message);
  }

  // Check if employee_types has rows
  const typeCountResult = await prisma.$queryRawUnsafe<any[]>(`SELECT COUNT(*) FROM public.employee_types WHERE deleted_at IS NULL;`);
  const typeCount = Number(typeCountResult[0]?.count || 0);
  console.log(`Current employee_types count: ${typeCount}`);
  if (typeCount === 0) {
    console.log('Seeding default employee_types...');
    await prisma.$executeRawUnsafe(`
      INSERT INTO public.employee_types (name, sort_order, status)
      VALUES 
        ('Full-time', 1, 'active'),
        ('Part-time', 2, 'active'),
        ('Internship', 3, 'active'),
        ('Probation', 4, 'active'),
        ('Contractor', 5, 'active')
      ON CONFLICT DO NOTHING;
    `);
    console.log('Default employee_types seeded.');
  }

  // Check if employee_levels has rows
  const levelCountResult = await prisma.$queryRawUnsafe<any[]>(`SELECT COUNT(*) FROM public.employee_levels WHERE deleted_at IS NULL;`);
  const levelCount = Number(levelCountResult[0]?.count || 0);
  console.log(`Current employee_levels count: ${levelCount}`);
  if (levelCount === 0) {
    console.log('Seeding default employee_levels...');
    await prisma.$executeRawUnsafe(`
      INSERT INTO public.employee_levels (name, remark, status, sort_order)
      VALUES
        ('Intern', 'Entry-level internship position', 'active', 1),
        ('Junior', 'Early-career employee with 0–2 years exp.', 'active', 2),
        ('Mid-level', 'Employee with 2–5 years relevant experience.', 'active', 3),
        ('Senior', 'Experienced employee with 5+ years.', 'active', 4),
        ('Lead', 'Technical or functional team lead.', 'active', 5),
        ('Manager', 'Department or team manager.', 'active', 6),
        ('Director', 'Director-level leadership role.', 'active', 7),
        ('Executive', 'C-suite or executive leadership.', 'active', 8)
      ON CONFLICT DO NOTHING;
    `);
    console.log('Default employee_levels seeded.');
  }

  const finalTypes = await prisma.employee_types.findMany();
  console.log(`employee_types verified: ${finalTypes.length} records`);
  const finalLevels = await prisma.employee_levels.findMany();
  console.log(`employee_levels verified: ${finalLevels.length} records`);
}

migrate()
  .then(() => {
    console.log('Migration successfully completed!');
    process.exit(0);
  })
  .catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
  });

