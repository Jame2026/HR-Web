import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useMemo, useCallback } from "react";
import type { AppRole, UserAssignment } from "../../types";
import { ALL_MODULES, MODULE_GROUPS, getModulePermissionActions, type ModuleConfig } from "../../modulesConfig";
import {
  ROLE_CATEGORIES,
  type RoleCategoryDefinition,
  getRoleCategoryKey,
  isDefaultCanonicalRole,
} from "../../constants";
import { invalidatePermissionsCache } from "@/features/auth";
import type { MatrixColumn, CategoryGroup } from "./types";
import { api } from "@/shared/lib/apiClient";
import {
  GRANT_SEPARATOR,
  actionGrantKey,
  buildCheckedGrants,
  buildStoredGrants,
  countPermissionDiff,
  moduleKeyOf,
  type ModuleCatalogEntry,
} from "./permissionGrants";

interface UseRolePermissionMatrixOptions {
  roles: AppRole[];
  users: UserAssignment[];
  canManageRoles?: boolean;
  showToast?: (msg: string, type?: "ok" | "err") => void;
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
}: UseRolePermissionMatrixOptions) {
  const [searchPermission, setSearchPermission] = useState("");
  const [selectedCategoryKey, setSelectedCategoryKey] = useState<string>("all");
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [activeMenuKey, setActiveMenuKey] = useState<string | number | null>(null);

  // Draft checkboxes. Only roles the admin actually touched are stored, so the
  // diff against the server snapshot stays cheap on large role lists.
  const [draftGrants, setDraftGrants] = useState<GrantMap>(() => new Map());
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

  const categoryGroups: CategoryGroup[] = useMemo(() => {
    return ROLE_CATEGORIES.map((meta: RoleCategoryDefinition) => {
      const categoryRoles = roles.filter((r) => getRoleCategoryKey(r) === meta.key);
      const defaultRole = categoryRoles.find((r) => isDefaultCanonicalRole(r)) || categoryRoles[0] || null;
      const customPositions = categoryRoles.filter((r) => !isDefaultCanonicalRole(r));
      const categoryUsers = users.filter((u) => categoryRoles.some((r) => r.id === u.role_id));

      return {
        meta,
        defaultRole,
        categoryRoles,
        customPositions,
        categoryUsers,
        totalPositions: categoryRoles.length,
      };
    });
  }, [roles, users]);

  const displayedColumns: MatrixColumn[] = useMemo(() => {
    if (selectedCategoryKey === "all") {
      return categoryGroups
        .map((g) => {
          if (!g.defaultRole) return null;
          return {
            role: g.defaultRole,
            meta: g.meta,
            categoryRoles: g.categoryRoles,
            customPositions: g.customPositions,
            categoryUsers: g.categoryUsers,
            totalPositions: g.categoryRoles.length,
            isCategoryDefaultView: true,
          };
        })
        .filter(Boolean) as MatrixColumn[];
    } else {
      const g = categoryGroups.find((grp) => grp.meta.key === selectedCategoryKey);
      if (!g) return [];
      return g.categoryRoles.map((r) => ({
        role: r,
        meta: g.meta,
        categoryRoles: g.categoryRoles,
        customPositions: g.customPositions,
        categoryUsers: g.categoryUsers.filter((u) => u.role_id === r.id),
        totalPositions: g.categoryRoles.length,
        isCategoryDefaultView: false,
      }));
    }
  }, [categoryGroups, selectedCategoryKey]);

  const filteredModulesByGroup = useMemo(() => {
    const q = searchPermission.toLowerCase().trim();
    const map: Record<string, ModuleConfig[]> = {};

    MODULE_GROUPS.forEach((group) => {
      const list = ALL_MODULES.filter((m) => m.group === group);
      if (!q) {
        map[group] = list;
      } else {
        map[group] = list.filter(
          (m) =>
            (m.label.toLowerCase().includes(q) || appUiText(m.label).toLowerCase().includes(q)) ||
            m.key.toLowerCase().includes(q) ||
            (m.description || "").toLowerCase().includes(q),
        );
      }
    });

    return map;
  }, [searchPermission]);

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
    () => countPermissionDiff(savedGrants, draftGrants),
    [savedGrants, draftGrants],
  );

  const handleSaveChanges = async () => {
    if (dirtyCount === 0) return;
    setIsSaving(true);

    try {
      // Only roles whose grants actually changed travel to the server.
      const changedRoles = roles.filter((role) => {
        const draft = draftGrants.get(role.id);
        if (!draft) return false;
        const saved = savedGrants.get(role.id) ?? new Set<string>();
        return countPermissionDiff(new Map([[role.id, saved]]), new Map([[role.id, draft]])) > 0;
      });

      const results = await Promise.all(
        changedRoles.map(async (role) => {
          const draft = draftGrants.get(role.id)!;
          return api
            .put(`/auth/admin/app-roles/${role.id}`, {
              allowed_modules: buildStoredGrants(draft, MODULE_CATALOG),
            })
            .then(() => ({ error: null }))
            .catch((error) => ({ error }));
        }),
      );

      const hasError = results.some((r) => r.error);
      if (hasError) {
        if (showToast) showToast("Some changes could not be saved. Please retry.", "err");
      } else {
        if (showToast) {
          showToast(
            `Saved ${dirtyCount} permission change${dirtyCount === 1 ? "" : "s"} across ${changedRoles.length} role${changedRoles.length === 1 ? "" : "s"}.`,
            "ok",
          );
        }
        setDraftGrants(new Map());
        invalidatePermissionsCache();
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
