import { api } from "@/shared/lib/apiClient";

/**
 * One employee by ID through the server, which returns basic directory fields unless the caller
 * may manage that employee. Resolves to null when the employee does not exist or the request fails.
 */
export async function fetchEmployeeById<T = any>(id: string | null | undefined): Promise<T | null> {
  if (!id) return null;
  try {
    return await api.get<T>(`/employees/${encodeURIComponent(id)}`);
  } catch {
    return null;
  }
}
