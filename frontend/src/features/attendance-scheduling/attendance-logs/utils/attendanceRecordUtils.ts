export function isPersistedAttendanceRecordId(id: number | string): boolean {
  if (typeof id === "number") return id > 0;
  if (!id || id.startsWith("log-") || id.startsWith("row-")) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
}
