import { api } from "@/shared/lib/apiClient";
import type { AppRole } from "../../types";
import type { ReasonPolicy } from "./types";
import { buildStoredGrants, countPermissionDiff, type ModuleCatalogEntry } from "./permissionGrants";

export interface MatrixSaveInput {
  roles: AppRole[];
  savedGrants: Map<number, Set<string>>;
  draftGrants: Map<number, Set<string>>;
  changedReasonRoles: AppRole[];
  reasonPolicyFor: (role: AppRole) => ReasonPolicy;
}

export interface MatrixSaveResult {
  failed: number;
  savedRoles: number;
}

/**
 * Writes every changed role once.
 *
 * A role that changed both its module grants and its reason flags is still a
 * single `app_roles` row, so both field sets travel in one request instead of
 * racing two writes against each other.
 */
export async function saveMatrixChanges(
  { roles, savedGrants, draftGrants, changedReasonRoles, reasonPolicyFor }: MatrixSaveInput,
  catalog: ModuleCatalogEntry[],
): Promise<MatrixSaveResult> {
  const changedRoles = roles.filter((role) => {
    const draft = draftGrants.get(role.id);
    if (!draft) return false;
    const saved = savedGrants.get(role.id) ?? new Set<string>();
    return countPermissionDiff(new Map([[role.id, saved]]), new Map([[role.id, draft]])) > 0;
  });

  const targets = new Map<number, { role: AppRole; grants: boolean; reasons: boolean }>();
  for (const role of changedRoles) targets.set(role.id, { role, grants: true, reasons: false });
  for (const role of changedReasonRoles) {
    const existing = targets.get(role.id);
    if (existing) existing.reasons = true;
    else targets.set(role.id, { role, grants: false, reasons: true });
  }

  const results = await Promise.all(
    [...targets.values()].map(async ({ role, grants, reasons }) => {
      const body: Record<string, unknown> = {};
      if (grants) body.allowed_modules = buildStoredGrants(draftGrants.get(role.id)!, catalog);
      if (reasons) {
        const policy = reasonPolicyFor(role);
        body.attendance_late_reason = policy.late;
        body.attendance_early_reason = policy.early;
      }
      return api
        .put(`/auth/admin/app-roles/${role.id}`, body)
        .then(() => true)
        .catch(() => false);
    }),
  );

  return { failed: results.filter((ok) => !ok).length, savedRoles: targets.size };
}
