/** Database rules that mean "someone else got there first", turned into messages a person can act on. */
const CONFLICTS = [
  { marks: ['room_bookings_no_overlap', '23P01'], message: 'This room is already booked during this time' },
  { marks: ['meeting_rooms_branch_name_active_key'], message: 'A room with this name already exists in this branch' },
];

export function databaseConflictMessage(error: unknown): string | null {
  if (!(error instanceof Error)) return null;
  // Prisma reports these in the message or in `meta`, depending on the kind of query.
  const details = `${error.message} ${JSON.stringify((error as Error & { meta?: unknown }).meta ?? {})}`;
  return CONFLICTS.find(({ marks }) => marks.some((mark) => details.includes(mark)))?.message ?? null;
}
