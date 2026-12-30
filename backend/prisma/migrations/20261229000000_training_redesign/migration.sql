ALTER TABLE public.training_courses
  ADD COLUMN cover_image_url text,
  ADD COLUMN location_type text CONSTRAINT training_courses_location_type_check CHECK (location_type IN ('room', 'online', 'offsite')),
  ADD COLUMN meeting_room_id uuid CONSTRAINT training_courses_meeting_room_id_fkey REFERENCES public.meeting_rooms(id) ON DELETE SET NULL,
  ADD COLUMN finish_by date;

-- Existing duplicates must be resolved by a person; this migration never removes data.
DO $$
DECLARE duplicates integer;
BEGIN
  SELECT count(*) INTO duplicates FROM (
    SELECT 1 FROM public.training_enrollments WHERE deleted_at IS NULL
    GROUP BY course_id, employee_id HAVING count(*) > 1
  ) AS pairs;
  IF duplicates > 0 THEN
    RAISE EXCEPTION 'training_redesign: % course/employee pair(s) have more than one active training enrollment. Resolve them, then re-run. List them with: SELECT course_id, employee_id, count(*) FROM public.training_enrollments WHERE deleted_at IS NULL GROUP BY 1, 2 HAVING count(*) > 1;', duplicates;
  END IF;
END $$;

CREATE UNIQUE INDEX training_enrollments_active_course_employee_key
  ON public.training_enrollments (course_id, employee_id) WHERE deleted_at IS NULL;
