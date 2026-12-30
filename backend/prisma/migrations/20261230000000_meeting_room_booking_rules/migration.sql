-- Meeting Rooms redesign, step 1: booking scope, deactivation, unique names, course link, conflict rule.

-- A soft-deleted booking must release its slot. Back-to-back bookings stay allowed (half-open tsrange).
ALTER TABLE public.room_bookings DROP CONSTRAINT IF EXISTS room_bookings_no_overlap;
ALTER TABLE public.room_bookings ADD CONSTRAINT room_bookings_no_overlap
  EXCLUDE USING gist (
    room_id WITH =,
    tsrange((date + start_time)::timestamp, (date + end_time)::timestamp) WITH &&
  ) WHERE (status IN ('pending', 'approved') AND deleted_at IS NULL);

-- Who may book a room, separate from the branch that hosts it.
ALTER TABLE public.meeting_rooms ADD COLUMN booking_scope text NOT NULL DEFAULT 'company'
  CONSTRAINT meeting_rooms_booking_scope_check CHECK (booking_scope IN ('company', 'branch'));
UPDATE public.meeting_rooms SET booking_scope = 'branch' WHERE branch_id IS NOT NULL;
ALTER TABLE public.meeting_rooms ADD CONSTRAINT meeting_rooms_branch_scope_check
  CHECK (booking_scope = 'company' OR branch_id IS NOT NULL);

ALTER TABLE public.meeting_rooms ADD COLUMN deactivated_at timestamptz;

-- Room names are unique per branch. Existing duplicates must be resolved by a person; nothing is changed here.
DO $$
DECLARE duplicates text;
BEGIN
  SELECT string_agg(format('branch %s: "%s" (ids %s)', branch_id, name_key, ids), '; ')
    INTO duplicates
    FROM (
      SELECT branch_id, lower(btrim(name)) AS name_key, string_agg(id::text, ', ') AS ids
        FROM public.meeting_rooms
       WHERE deleted_at IS NULL AND branch_id IS NOT NULL
       GROUP BY branch_id, lower(btrim(name))
      HAVING count(*) > 1
    ) grouped;
  IF duplicates IS NOT NULL THEN
    RAISE EXCEPTION 'Duplicate meeting room names must be resolved before this migration: %', duplicates;
  END IF;
END $$;
CREATE UNIQUE INDEX meeting_rooms_branch_name_active_key
  ON public.meeting_rooms (branch_id, lower(btrim(name))) WHERE deleted_at IS NULL;

-- A training booking now points at its course instead of being matched by title.
ALTER TABLE public.room_bookings ADD COLUMN training_course_id uuid
  CONSTRAINT room_bookings_training_course_id_fkey REFERENCES public.training_courses(id) ON DELETE SET NULL;
CREATE INDEX idx_room_bookings_training_course_id ON public.room_bookings (training_course_id);

-- Link only unambiguous rows: exactly one live course has that title on the booking date.
UPDATE public.room_bookings b
   SET training_course_id = c.id
  FROM public.training_courses c
 WHERE b.training_course_id IS NULL
   AND c.deleted_at IS NULL
   AND c.scheduled_date = b.date
   AND b.title = '🎓 Training: ' || c.title
   AND 1 = (
     SELECT count(*) FROM public.training_courses other
      WHERE other.deleted_at IS NULL AND other.scheduled_date = b.date AND other.title = c.title
   );
