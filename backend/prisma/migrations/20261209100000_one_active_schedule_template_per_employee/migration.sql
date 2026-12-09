
-- 1. Columns behind the partial unique index
ALTER TABLE public.schedule_template_assignments
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE public.schedule_template_assignments
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE public.schedule_template_assignments
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

-- 2. Derive the initial state from the template: an assignment to a disabled or
--    soft-deleted template is not active and must not block its employee.
UPDATE public.schedule_template_assignments a
SET is_active = false,
    deleted_at = now(),
    updated_at = now()
FROM public.schedule_templates t
WHERE t.id = a.template_id
  AND (t.status = 'Disabled' OR t.deleted_at IS NOT NULL)
  AND a.is_active;

-- 3. Refuse to continue while an employee still holds several active templates.
DO $$
DECLARE
  duplicate_count INTEGER;
  setting_duplicate_count INTEGER;
BEGIN
  SELECT count(*) INTO duplicate_count
  FROM (
    SELECT employee_id
    FROM public.schedule_template_assignments
    WHERE is_active AND deleted_at IS NULL
    GROUP BY employee_id
    HAVING count(*) > 1
  ) duplicates;

  IF duplicate_count > 0 THEN
    RAISE EXCEPTION
      'Cannot create uniq_active_template_per_employee: % employee(s) still hold more than one active schedule template. Run backend/prisma/sql/find-employees-with-multiple-templates.sql, clean up the rows, then re-run this migration.',
      duplicate_count;
  END IF;

  -- The relational index cannot police the JSON setting, and that is where most
  -- real rosters live today. Report those duplicates too instead of leaving them
  -- for a later write to trip over.
  SELECT count(*) INTO setting_duplicate_count
  FROM (
    SELECT employee_id.value AS employee_id
    FROM public.system_settings s
    CROSS JOIN LATERAL jsonb_array_elements(s.value::jsonb) AS template(item)
    CROSS JOIN LATERAL jsonb_array_elements_text(
      CASE WHEN jsonb_typeof(template.item -> 'assigned_employee_ids') = 'array'
           THEN template.item -> 'assigned_employee_ids' ELSE '[]'::jsonb END
    ) AS employee_id(value)
    WHERE s.key = 'schedule_templates'
      AND coalesce(template.item ->> 'status', 'Active') <> 'Disabled'
    GROUP BY employee_id.value
    HAVING count(*) > 1
  ) setting_duplicates;

  IF setting_duplicate_count > 0 THEN
    RAISE NOTICE
      'WARNING: % employee(s) still hold more than one active template in the schedule_templates JSON setting. The partial index does not cover that store; query 4 of backend/prisma/sql/find-employees-with-multiple-templates.sql lists them.',
      setting_duplicate_count;
  END IF;
END
$$;

-- 4. The rule itself.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_template_per_employee
  ON public.schedule_template_assignments (employee_id)
  WHERE is_active = true AND deleted_at IS NULL;

-- 5. Assignments are now updated in place (activate / deactivate), which the
--    table-level policy did not allow, so add an UPDATE policy.
DROP POLICY IF EXISTS "Allow all authenticated update schedule_template_assignments" ON public.schedule_template_assignments;
CREATE POLICY "Allow all authenticated update schedule_template_assignments" ON public.schedule_template_assignments
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

-- 6. The rule is read per template (roster) and per employee (conflict checks).
CREATE INDEX IF NOT EXISTS idx_sta_active_template
  ON public.schedule_template_assignments (template_id)
  WHERE is_active = true AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_sta_active_employee
  ON public.schedule_template_assignments (employee_id)
  WHERE is_active = true AND deleted_at IS NULL;
