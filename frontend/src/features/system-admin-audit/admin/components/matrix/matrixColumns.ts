import type { AppRole, UserAssignment } from "../../types";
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
 * "all" renders every role, each category's default followed by its sub roles;
 * a specific category renders only its own.
 */
export function buildDisplayedColumns(
  categoryGroups: CategoryGroup[],
  selectedCategoryKey: string,
): MatrixColumn[] {
  if (selectedCategoryKey === "all") {
    return categoryGroups.flatMap((group) => buildDisplayedColumns(categoryGroups, group.meta.key));
  }

  const group = categoryGroups.find((entry) => entry.meta.key === selectedCategoryKey);
  if (!group) return [];
  // The category's default role leads, so its sub roles read as belonging to it.
  const ordered = [...group.categoryRoles].sort(
    (a, b) => Number(b.id === group.defaultRole?.id) - Number(a.id === group.defaultRole?.id),
  );
  return ordered.map((role) => ({
    role,
    meta: group.meta,
    categoryRoles: group.categoryRoles,
    customPositions: group.customPositions,
    categoryUsers: group.categoryUsers.filter((user) => user.role_id === role.id),
    totalPositions: group.categoryRoles.length,
    isCategoryDefaultView: false,
  }));
}
