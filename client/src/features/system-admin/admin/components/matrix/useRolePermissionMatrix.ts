import { useState, useMemo, useCallback } from "react";
import type { AppRole, UserAssignment } from "../../types";
import { ALL_MODULES, MODULE_GROUPS, type ModuleConfig } from "../../modulesConfig";
import {
  ROLE_CATEGORIES,
  type RoleCategoryDefinition,
  getRoleCategoryKey,
  isDefaultCanonicalRole,
} from "../../constants";
import { invalidatePermissionsCache } from "@/hooks/usePermissions";
import type { MatrixColumn, CategoryGroup } from "./types";
import { api } from "@/shared/lib/apiClient";

interface UseRolePermissionMatrixOptions {
  roles: AppRole[];
  users: UserAssignment[];
  canManageRoles?: boolean;
  showToast?: (msg: string, type?: "ok" | "err") => void;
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

  // Local state for modified permissions (roleId -> allowed_modules array)
  const [dirtyPermissions, setDirtyPermissions] = useState<Record<number, string[]>>({});
  const [isSaving, setIsSaving] = useState(false);

  const totalSystemModules = ALL_MODULES.length;

  const getRoleModules = useCallback(
    (role: AppRole): string[] => {
      if (dirtyPermissions[role.id] !== undefined) {
        return dirtyPermissions[role.id];
      }
      return role.allowed_modules || [];
    },
    [dirtyPermissions]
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
            m.label.toLowerCase().includes(q) ||
            m.key.toLowerCase().includes(q) ||
            (m.description || "").toLowerCase().includes(q)
        );
      }
    });

    return map;
  }, [searchPermission]);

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

  const handleTogglePermission = useCallback(
    (role: AppRole, moduleKey: string) => {
      if (!canManageRoles) return;

      const current = getRoleModules(role);
      const isWildcard = current.includes("*");
      const hasMod = isWildcard || current.includes(moduleKey);

      let next: string[];
      if (isWildcard) {
        next = ALL_MODULES.map((m) => m.key).filter((k) => k !== moduleKey);
      } else if (hasMod) {
        next = current.filter((k) => k !== moduleKey);
      } else {
        next = [...current, moduleKey];
        if (next.length >= ALL_MODULES.length) {
          next = ["*"];
        }
      }

      setDirtyPermissions((prev) => ({
        ...prev,
        [role.id]: next,
      }));
    },
    [canManageRoles, getRoleModules]
  );

  const handleToggleGroup = useCallback(
    (role: AppRole, groupName: string) => {
      if (!canManageRoles) return;

      const groupModules = ALL_MODULES.filter((m) => m.group === groupName).map((m) => m.key);
      const current = getRoleModules(role);
      const isWildcard = current.includes("*");
      const isAllChecked =
        isWildcard || groupModules.every((k) => current.includes(k));

      let next: string[];
      if (isAllChecked) {
        if (isWildcard) {
          next = ALL_MODULES.map((m) => m.key).filter((k) => !groupModules.includes(k));
        } else {
          next = current.filter((k) => !groupModules.includes(k));
        }
      } else {
        if (isWildcard) {
          next = ["*"];
        } else {
          const set = new Set([...current, ...groupModules]);
          next = Array.from(set);
          if (next.length >= ALL_MODULES.length) {
            next = ["*"];
          }
        }
      }

      setDirtyPermissions((prev) => ({
        ...prev,
        [role.id]: next,
      }));
    },
    [canManageRoles, getRoleModules]
  );

  const dirtyCount = Object.keys(dirtyPermissions).length;

  const handleSaveChanges = async () => {
    if (dirtyCount === 0) return;
    setIsSaving(true);

    try {
      const updates = Object.entries(dirtyPermissions).map(async ([roleIdStr, allowed_modules]) => {
        const roleId = Number(roleIdStr);
        // Global administrators only; the server rejects the change otherwise.
        return api.patch(`/auth/admin/app-roles/${roleId}`, { allowed_modules })
          .then(() => ({ error: null }))
          .catch((error) => ({ error }));
      });

      const results = await Promise.all(updates);
      const hasError = results.some((r) => r.error);

      if (hasError) {
        if (showToast) showToast("Some changes could not be saved. Please retry.", "err");
      } else {
        if (showToast) showToast(`Successfully saved permissions for ${dirtyCount} role${dirtyCount > 1 ? "s" : ""}!`, "ok");
        setDirtyPermissions({});
        invalidatePermissionsCache();
      }
    } catch (err: any) {
      if (showToast) showToast(err?.message || "Failed to save permissions", "err");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDiscardChanges = () => {
    setDirtyPermissions({});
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
    dirtyPermissions,
    isSaving,
    totalSystemModules,
    getRoleModules,
    categoryGroups,
    displayedColumns,
    filteredModulesByGroup,
    toggleGroupCollapse,
    expandAllGroups,
    collapseAllGroups,
    handleTogglePermission,
    handleToggleGroup,
    dirtyCount,
    handleSaveChanges,
    handleDiscardChanges,
  };
}
