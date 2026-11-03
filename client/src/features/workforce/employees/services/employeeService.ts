import { api } from "@/shared/lib/apiClient";

type Result<T> = { data: T | null; error: { message: string; status?: number; code?: string; details?: string } | null };

/**
 * PATCH /employees/:id. Returns the Supabase-style { data, error } shape so existing callers keep their
 * error handling. The server checks access per field: own contact details, 'employees' for the rest,
 * and 'payroll' for pay fields.
 */
export async function updateEmployee<T = any>(id: string, patch: Record<string, unknown>): Promise<Result<T>> {
  try {
    return { data: await api.patch<T>(`/employees/${encodeURIComponent(id)}`, patch), error: null };
  } catch (err: any) {
    const status = err?.statusCode;
    // 409 = duplicate email/phone; reported with Postgres's unique-violation code so existing checks still match.
    return { data: null, error: { message: err?.message || "Failed to update employee", status, code: status === 409 ? "23505" : undefined } };
  }
}

export interface DuplicateMatch { id: string; first_name: string; last_name: string; display_name: string | null; full_name: string | null }

export const checkEmployeeDuplicates = (input: { excludeId?: string | null; email?: string | null; phone?: string | null; employeeCode?: string | null }) =>
  api.post<{ email: DuplicateMatch | null; phone: DuplicateMatch | null; employeeCode: boolean }>("/employees/duplicate-check", input);
