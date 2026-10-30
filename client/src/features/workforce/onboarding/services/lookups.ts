import { api } from "@/shared/lib/apiClient";

/** Wraps an API promise in the Supabase { data, error } shape the onboarding hooks expect. */
export function asResult<T>(promise: Promise<T>): Promise<{ data: T | null; error: { message: string } | null }> {
  return promise.then((data) => ({ data, error: null })).catch((err) => ({ data: null, error: { message: err?.message || "Request failed" } }));
}

/** Active employees from the projected directory (basic fields unless the caller may manage them). */
export const activeEmployees = (branchId?: string | null) =>
  api.get<any[]>(`/employees/directory${branchId ? `?branchId=${encodeURIComponent(branchId)}` : ""}`)
    .then((rows) => rows.filter((row) => !row.status || row.status === "active"));

export const listBranches = () => api.get<any[]>("/reference/branches");

/** Activates a hired employee (needs 'employees' access for their branch). */
export const activateEmployee = (employeeId: string) => api.patch(`/employees/${encodeURIComponent(employeeId)}/status`, { status: "active" });
