-- 1. One row per offending employee, listing every template they hold.
SELECT
  e.id                                    AS employee_id,
  coalesce(nullif(trim(e.employee_code), ''), e.id::text) AS employee_code,
  trim(concat_ws(' ', e.first_name, e.last_name))         AS employee_name,
  count(*)                                AS active_template_count,
  array_agg(t.title ORDER BY t.title)      AS template_titles,
  array_agg(a.template_id ORDER BY t.title) AS template_ids
FROM public.schedule_template_assignments a
JOIN public.schedule_templates t ON t.id = a.template_id
JOIN public.employees e          ON e.id = a.employee_id
WHERE a.is_active
  AND a.deleted_at IS NULL
GROUP BY e.id, e.employee_code, e.first_name, e.last_name
HAVING count(*) > 1
ORDER BY active_template_count DESC, employee_code;

-- 2. Same offenders, one row per assignment, so it is obvious which row to
--    deactivate (set is_active = false, deleted_at = now()).
SELECT
  coalesce(nullif(trim(e.employee_code), ''), e.id::text) AS employee_code,
  trim(concat_ws(' ', e.first_name, e.last_name))         AS employee_name,
  t.id                                                    AS template_id,
  t.title                                                 AS template_title,
  t.status                                                AS template_status,
  t.deleted_at                                            AS template_deleted_at,
  a.id                                                    AS assignment_id,
  a.created_at                                            AS assigned_at,
  a.is_active,
  a.deleted_at                                            AS assignment_deleted_at
FROM public.schedule_template_assignments a
JOIN public.schedule_templates t ON t.id = a.template_id
JOIN public.employees e          ON e.id = a.employee_id
WHERE a.employee_id IN (
  SELECT employee_id
  FROM public.schedule_template_assignments
  WHERE is_active AND deleted_at IS NULL
  GROUP BY employee_id
  HAVING count(*) > 1
)
ORDER BY employee_code, assigned_at;

-- 3. Templates that still list employees while being disabled or deleted. Those
--    assignments are excluded from the roster by the application, and the migration deactivates them.
SELECT
  t.id            AS template_id,
  t.title         AS template_title,
  t.status        AS template_status,
  t.deleted_at    AS template_deleted_at,
  count(*)        AS still_active_assignments
FROM public.schedule_template_assignments a
JOIN public.schedule_templates t ON t.id = a.template_id
WHERE a.is_active
  AND a.deleted_at IS NULL
  AND (t.status = 'Disabled' OR t.deleted_at IS NOT NULL)
GROUP BY t.id, t.title, t.status, t.deleted_at
ORDER BY still_active_assignments DESC;

-- 4. Duplicates that only exist in the legacy `schedule_templates` JSON setting,
--    i.e. templates the browser minted (`st-…`) and never stored relationally.
WITH configured AS (
  SELECT
    template.item ->> 'id'     AS template_id,
    template.item ->> 'title'  AS template_title,
    template.item ->> 'status' AS template_status,
    employee_id.value          AS employee_id
  FROM public.system_settings s
  CROSS JOIN LATERAL jsonb_array_elements(s.value::jsonb) AS template(item)
  CROSS JOIN LATERAL jsonb_array_elements_text(
    CASE
      WHEN jsonb_typeof(template.item -> 'assigned_employee_ids') = 'array'
        THEN template.item -> 'assigned_employee_ids'
      ELSE '[]'::jsonb
    END
  ) AS employee_id(value)
  WHERE s.key = 'schedule_templates'
    AND coalesce(template.item ->> 'status', 'Active') <> 'Disabled'
)
SELECT
  employee_id,
  count(*)                 AS active_template_count,
  array_agg(template_title ORDER BY template_title) AS template_titles,
  array_agg(template_id    ORDER BY template_title) AS template_ids
FROM configured
GROUP BY employee_id
HAVING count(*) > 1
ORDER BY active_template_count DESC;
