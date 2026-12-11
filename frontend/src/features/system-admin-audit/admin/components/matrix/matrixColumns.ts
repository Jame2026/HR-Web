import { uiText as appUiText } from "@/i18n/ui-text";
import type { AppRole, UserAssignment } from "../../types";
import { ALL_MODULES, MODULE_GROUPS, type ModuleConfig } from "../../modulesConfig";
import {
  ROLE_CATEGORIES,
  type RoleCategoryDefinition,
  getRoleCategoryKey,
  isDefaultCanonicalRole,
} from "../../constants";
import type { MatrixColumn, CategoryGroup } from "./types";

/** One group per role category, with its default role resolved. */
export function buildCategoryGroups(roles: AppRole[], users: UserAssignment[]): CategoryGroup[] {
  return ROLE_CATEGORIES.map((meta: RoleCategoryDefinition) => {
    const categoryRoles = roles.filter((role) => getRoleCategoryKey(role) === meta.key);
    const defaultRole = categoryRoles.find((role) => isDefaultCanonicalRole(role)) || categoryRoles[0] || null;

    return {
      meta,
      defaultRole,
      categoryRoles,
      customPositions: categoryRoles.filter((role) => !isDefaultCanonicalRole(role)),
      categoryUsers: users.filter((user) => categoryRoles.some((role) => role.id === user.role_id)),
      totalPositions: categoryRoles.length,
    };
  });
}

/**
 * The role columns on show.
 *
 * "all" renders one representative role per category; a specific category
 * renders every role it holds.
 */
export function buildDisplayedColumns(
  categoryGroups: CategoryGroup[],
  selectedCategoryKey: string,
): MatrixColumn[] {
  if (selectedCategoryKey === "all") {
    return categoryGroups
      .map((group) => {
        if (!group.defaultRole) return null;
        return {
          role: group.defaultRole,
          meta: group.meta,
          categoryRoles: group.categoryRoles,
          customPositions: group.customPositions,
          categoryUsers: group.categoryUsers,
          totalPositions: group.categoryRoles.length,
          isCategoryDefaultView: true,
        };
      })
      .filter(Boolean) as MatrixColumn[];
  }

  const group = categoryGroups.find((entry) => entry.meta.key === selectedCategoryKey);
  if (!group) return [];
  return group.categoryRoles.map((role) => ({
    role,
    meta: group.meta,
    categoryRoles: group.categoryRoles,
    customPositions: group.customPositions,
    categoryUsers: group.categoryUsers.filter((user) => user.role_id === role.id),
    totalPositions: group.categoryRoles.length,
    isCategoryDefaultView: false,
  }));
}

/** Modules matching the search box, keyed by group. */
export function filterModulesByGroup(searchPermission: string): Record<string, ModuleConfig[]> {
  const query = searchPermission.toLowerCase().trim();
  const map: Record<string, ModuleConfig[]> = {};

  MODULE_GROUPS.forEach((group) => {
    const list = ALL_MODULES.filter((mod) => mod.group === group);
    map[group] = !query
      ? list
      : list.filter(
          (mod) =>
            mod.label.toLowerCase().includes(query) ||
            appUiText(mod.label).toLowerCase().includes(query) ||
            mod.key.toLowerCase().includes(query) ||
            (mod.description || "").toLowerCase().includes(query),
        );
  });

  return map;
}
