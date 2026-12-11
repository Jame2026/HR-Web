import { useState, useMemo, useCallback } from "react";
import type { AppRole, UserAssignment } from "../../types";
import { ALL_MODULES, MODULE_GROUPS, getModulePermissionActions } from "../../modulesConfig";
import { invalidatePermissionsCache } from "@/features/auth";
import type { CategoryGroup } from "./types";
import {
  GRANT_SEPARATOR,
  actionGrantKey,
  buildCheckedGrants,
  countPermissionDiff,
  moduleKeyOf,
  type ModuleCatalogEntry,
} from "./permissionGrants";
import { useReasonPolicyDraft } from "./useReasonPolicyDraft";
import { saveMatrixChanges } from "./matrixSave";
import { buildCategoryGroups, buildDisplayedColumns, filterModulesByGroup } from "./matrixColumns";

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
  const [searchPermission, setSearchPermission] = useState("");
  const [selectedCategoryKey, setSelectedCategoryKey] = useState<string>("all");
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [activeMenuKey, setActiveMenuKey] = useState<string | number | null>(null);

  // Draft checkboxes. Only roles the admin actually touched are stored, so the
  // diff against the server snapshot stays cheap on large role lists.
  const [draftGrants, setDraftGrants] = useState<GrantMap>(() => new Map());
  // The two attendance reason flags are their own app_roles columns, so they get
  // their own draft state instead of riding along with the module grants.
  const { reasonPolicyFor, handleToggleReason, changedReasonRoles, clearReasonDrafts } =
    useReasonPolicyDraft(roles, canManageRoles);
  const [isSaving, setIsSaving] = useState(false);

  const totalSystemModules = ALL_MODULES.length;

  /** What the server currently has, recomputed whenever the role list reloads. */
  const savedGrants = useMemo(
    () => snapshotGrants(roles),
    // role.allowed_modules is replaced on every reload, so the array is enough.
    [roles],
  );

  const checkedGrantsFor = useCallback(
    (role: AppRole): Set<string> => draftGrants.get(role.id) ?? savedGrants.get(role.id) ?? new Set<string>(),
    [draftGrants, savedGrants],
  );

  const categoryGroups: CategoryGroup[] = useMemo(
    () => buildCategoryGroups(roles, users),
    [roles, users],
  );

  const displayedColumns = useMemo(
    () => buildDisplayedColumns(categoryGroups, selectedCategoryKey),
    [categoryGroups, selectedCategoryKey],
  );

  const filteredModulesByGroup = useMemo(
    () => filterModulesByGroup(searchPermission),
    [searchPermission],
  );

  /** Modules still visible after the search, for the "2 of 40" count. */
  const visibleModuleCount = useMemo(
    () => Object.values(filteredModulesByGroup).reduce((total, list) => total + list.length, 0),
    [filteredModulesByGroup],
  );

  const toggleGroupCollapse = (group: string) => {
    setCollapsedGroups((prev) => ({
      ...prev,
      [group]: !prev[group],
    }));
  };

  const expandAllGroups = () => setCollapsedGroups({});
  const collapseAllGroups = () => {
    const all: Record<string, boolean> = {};
    MODULE_GROUPS.forEach((g) => {
      all[g] = true;
    });
    setCollapsedGroups(all);
  };

  /**
   * Toggles exactly one (role, module:action) pair. A role that already holds
   * the module outright is expanded into its individual grants first, so
   * revoking one column no longer revokes the module.
   */
  const handleTogglePermission = useCallback(
    (role: AppRole, moduleKey: string, action: string) => {
      if (!canManageRoles) return;

      const permissionKey = actionGrantKey(moduleKey, action);
      const current = checkedGrantsFor(role);
      const next = new Set(current);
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

  /** Row-level control: every column of one module for one role. */
  const handleToggleModule = useCallback(
    (role: AppRole, moduleKey: string) => {
      if (!canManageRoles) return;

      const mod = ALL_MODULES.find((m) => m.key === moduleKey);
      if (!mod) return;
      const actions = getModuleActions(mod.key);
      const current = checkedGrantsFor(role);
      const allOn = actions.every((action) => current.has(actionGrantKey(mod.key, action)));
      const next = new Set(current);
      for (const action of actions) {
        const key = actionGrantKey(mod.key, action);
        if (allOn) next.delete(key);
        else next.add(key);
      }

      setDraftGrants((prev) => {
        const map = new Map(prev);
        map.set(role.id, next);
        return map;
      });
    },
    [canManageRoles, checkedGrantsFor],
  );

  /** Bulk control: every column of every module in one group, for one role. */
  const handleToggleGroup = useCallback(
    (role: AppRole, groupName: string) => {
      if (!canManageRoles) return;

      const groupModules = ALL_MODULES.filter((m) => m.group === groupName);
      const current = checkedGrantsFor(role);
      const allOn = groupModules.every((m) =>
        getModuleActions(m.key).every((action) => current.has(actionGrantKey(m.key, action))),
      );

      const next = new Set(current);
      for (const mod of groupModules) {
        for (const action of getModuleActions(mod.key)) {
          const key = actionGrantKey(mod.key, action);
          if (allOn) next.delete(key);
          else next.add(key);
        }
      }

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
    searchPermission,
    setSearchPermission,
    selectedCategoryKey,
    setSelectedCategoryKey,
    collapsedGroups,
    activeMenuKey,
    setActiveMenuKey,
    isSaving,
    totalSystemModules,
    visibleModuleCount,
    checkedGrantsFor,
    reasonPolicyFor,
    handleToggleReason,
    changedReasonRoles,
    savedGrantsFor: (role: AppRole) => savedGrants.get(role.id) ?? new Set<string>(),
    categoryGroups,
    displayedColumns,
    filteredModulesByGroup,
    toggleGroupCollapse,
    expandAllGroups,
    collapseAllGroups,
    handleTogglePermission,
    handleToggleModule,
    handleToggleGroup,
    dirtyCount,
    handleSaveChanges,
    handleDiscardChanges,
  };
}

/** Action columns for a module key. */
function getModuleActions(moduleKey: string): string[] {
  return MODULE_CATALOG.find((m) => m.key === moduleKey)?.actions ?? [];
}

/** Re-exported so callers can inspect a role without the hook. */
export { moduleKeyOf, GRANT_SEPARATOR };
