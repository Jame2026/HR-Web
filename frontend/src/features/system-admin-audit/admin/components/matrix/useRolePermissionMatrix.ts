import { useState, useMemo, useCallback } from "react";
import type { AppRole, UserAssignment } from "../../types";
import { ALL_MODULES, getModulePermissionActions } from "../../modulesConfig";
import { invalidatePermissionsCache } from "@/features/auth";
import type { CategoryGroup } from "./types";
import {
  actionGrantKey,
  buildCheckedGrants,
  countPermissionDiff,
  type ModuleCatalogEntry,
} from "./permissionGrants";
import { useReasonPolicyDraft } from "./useReasonPolicyDraft";
import { saveMatrixChanges } from "./matrixSave";
import { buildCategoryGroups, buildDisplayedColumns } from "./matrixColumns";

interface UseRolePermissionMatrixOptions {
  roles: AppRole[];
  users: UserAssignment[];
  canManageRoles?: boolean;
  showToast?: (msg: string, type?: "ok" | "err") => void;
  onRefresh?: () => void | Promise<void>;
}

/** One role's ticked checkboxes, keyed by `module:action`. */
type GrantMap = Map<number, Set<string>>;

/** Every module with its action columns, built once for the whole matrix. */
const MODULE_CATALOG: ModuleCatalogEntry[] = ALL_MODULES.map((mod) => ({
  key: mod.key,
  actions: getModulePermissionActions(mod),
}));

function snapshotGrants(roles: AppRole[]): GrantMap {
  return new Map(
    roles.map((role) => [role.id, buildCheckedGrants(role.allowed_modules || [], MODULE_CATALOG)]),
  );
}

export function useRolePermissionMatrix({
  roles,
  users,
  canManageRoles = true,
  showToast,
  onRefresh,
}: UseRolePermissionMatrixOptions) {
  const [selectedCategoryKey, setSelectedCategoryKey] = useState<string>("all");

  // Draft checkboxes. Only roles the admin actually touched are stored, so the
  // diff against the server snapshot stays cheap on large role lists.
  const [draftGrants, setDraftGrants] = useState<GrantMap>(() => new Map());
  // The two attendance reason flags are their own app_roles columns, so they get
  // their own draft state instead of riding along with the module grants.
  const { reasonPolicyFor, handleToggleReason, changedReasonRoles, clearReasonDrafts } =
    useReasonPolicyDraft(roles, canManageRoles);
  const [isSaving, setIsSaving] = useState(false);

  /** What the server currently has, recomputed whenever the role list reloads. */
  const savedGrants = useMemo(
    () => snapshotGrants(roles),
    // role.allowed_modules is replaced on every reload, so the array is enough.
    [roles],
  );

  const savedGrantsFor = useCallback(
    (role: AppRole): Set<string> => savedGrants.get(role.id) ?? new Set<string>(),
    [savedGrants],
  );

  const checkedGrantsFor = useCallback(
    (role: AppRole): Set<string> => draftGrants.get(role.id) ?? savedGrantsFor(role),
    [draftGrants, savedGrantsFor],
  );

  const categoryGroups: CategoryGroup[] = useMemo(
    () => buildCategoryGroups(roles, users),
    [roles, users],
  );

  const displayedColumns = useMemo(
    () => buildDisplayedColumns(categoryGroups, selectedCategoryKey),
    [categoryGroups, selectedCategoryKey],
  );

  /**
   * Toggles exactly one (role, module:action) pair. A role that already holds
   * the module outright is expanded into its individual grants first, so
   * revoking one column no longer revokes the module.
   */
  const handleTogglePermission = useCallback(
    (role: AppRole, moduleKey: string, action: string) => {
      if (!canManageRoles) return;

      const permissionKey = actionGrantKey(moduleKey, action);
      const next = new Set(checkedGrantsFor(role));
      if (next.has(permissionKey)) next.delete(permissionKey);
      else next.add(permissionKey);

      setDraftGrants((prev) => {
        const map = new Map(prev);
        map.set(role.id, next);
        return map;
      });
    },
    [canManageRoles, checkedGrantsFor],
  );

  /** (roleId, permissionKey) pairs that differ from the saved snapshot. */
  const dirtyCount = useMemo(
    () => countPermissionDiff(savedGrants, draftGrants) + changedReasonRoles.length,
    [savedGrants, draftGrants, changedReasonRoles],
  );

  const handleSaveChanges = async () => {
    if (dirtyCount === 0) return;
    setIsSaving(true);

    try {
      const { failed, savedRoles } = await saveMatrixChanges(
        { roles, savedGrants, draftGrants, changedReasonRoles, reasonPolicyFor },
        MODULE_CATALOG,
      );

      if (failed > 0) {
        if (showToast) showToast("Some changes could not be saved. Please retry.", "err");
      } else {
        if (showToast) {
          showToast(
            `Saved ${dirtyCount} change${dirtyCount === 1 ? "" : "s"} across ${savedRoles} role${savedRoles === 1 ? "" : "s"}.`,
            "ok",
          );
        }
        setDraftGrants(new Map());
        clearReasonDrafts();
        invalidatePermissionsCache();
        // The role rows carry the saved flags, so reload them or the checkboxes
        // would fall back to the pre-save values. A failed reload keeps the save.
        try {
          await onRefresh?.();
        } catch {
          /* the changes are already stored; a stale list will refresh later */
        }
      }
    } catch (err: any) {
      if (showToast) showToast(err?.message || "Failed to save permissions", "err");
    } finally {
      setIsSaving(false);
    }
  };

  /** Restores the draft to the last saved server state. */
  const handleDiscardChanges = () => {
    setDraftGrants(new Map());
    clearReasonDrafts();
    if (showToast) showToast("Discarded unsaved matrix changes", "ok");
  };

  return {
    selectedCategoryKey,
    setSelectedCategoryKey,
    isSaving,
    checkedGrantsFor,
    savedGrantsFor,
    reasonPolicyFor,
    handleToggleReason,
    displayedColumns,
    handleTogglePermission,
    dirtyCount,
    handleSaveChanges,
    handleDiscardChanges,
  };
}
