import type { AuthAccountsResult } from "../types";
import { api } from "@/shared/lib/apiClient";

export async function listAuthAccounts(): Promise<AuthAccountsResult> {
  try {
    const result = await api.get<any>("/auth/admin/users");
    return {
      accounts: Array.isArray(result.users) ? result.users : [],
      assignments: Array.isArray(result.assignments) ? result.assignments : null,
      deleted_assignments: Array.isArray(result.deleted_assignments) ? result.deleted_assignments : null,
      orphaned_auth_user_ids: Array.isArray(result.orphaned_auth_user_ids)
        ? result.orphaned_auth_user_ids
        : null,
      roles: Array.isArray(result.roles) ? result.roles : null,
    };
  } catch (err) {
    console.warn("Notice: Auth accounts fetch error:", err);
    return { accounts: [], assignments: null, deleted_assignments: null, orphaned_auth_user_ids: null, roles: null };
  }
}
