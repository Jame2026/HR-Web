import { api } from "@/shared/lib/apiClient";

/** The caller's own attendance records (server scopes to the signed-in employee). */
export const ownAttendance = (from?: string, to?: string) => {
  const params = new URLSearchParams();
  if (from) params.set("from", from.slice(0, 10));
  if (to) params.set("to", to.slice(0, 10));
  const query = params.toString();
  return api.get<any[]>(`/attendance/my-records${query ? `?${query}` : ""}`);
};

/** Leave requests the caller may see for these employees, with dates as YYYY-MM-DD like Supabase returned. */
export const leavesFor = (employeeIds: string[]) =>
  api.get<any[]>(`/leaves?employeeId=${encodeURIComponent(employeeIds.join(","))}`).then((rows) =>
    rows.map((row) => ({
      ...row,
      start_date: typeof row.start_date === "string" ? row.start_date.slice(0, 10) : row.start_date,
      end_date: typeof row.end_date === "string" ? row.end_date.slice(0, 10) : row.end_date,
    })),
  );

/**
 * The employee's own outside-work tasks, newest first. GET /tasks returns every task the caller may see
 * (managers also see their team's), so this keeps only tasks assigned to `employeeId`.
 */
export const ownOutsideWorkTasks = (employeeId: string) =>
  api.get<any[]>("/tasks").then((rows) =>
    (rows || []).filter((t) => t.assigned_to === employeeId && t.is_outside_work && !t.deleted_at),
  );
