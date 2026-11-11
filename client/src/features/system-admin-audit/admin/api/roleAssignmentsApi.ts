import { api } from "@/shared/lib/apiClient";

export async function manageUserRole(
  action: "update_role" | "delete_assignment",
  assignmentId?: number | null,
  roleId?: number | null,
  email?: string | null,
  displayName?: string | null
) {
  await api.post("/auth/admin/roles", {
    action,
    assignmentId: assignmentId && assignmentId > 0 ? assignmentId : undefined,
    roleId: roleId ?? null,
    email: email || undefined,
    displayName: displayName || undefined,
  });
}
