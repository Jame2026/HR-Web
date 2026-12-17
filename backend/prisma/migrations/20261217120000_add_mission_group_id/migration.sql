-- Keep existing rows ungrouped. The application assigns one UUID per submission.
ALTER TABLE public.missions ADD COLUMN IF NOT EXISTS mission_group_id uuid;
CREATE INDEX IF NOT EXISTS idx_missions_group_id ON public.missions (mission_group_id);
