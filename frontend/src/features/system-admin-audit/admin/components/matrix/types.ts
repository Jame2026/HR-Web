import type { AppRole, UserAssignment } from "../../types";
import type { RoleCategoryDefinition } from "../../constants";

export interface RolePermissionMatrixProps {
  roles: AppRole[];
  users: UserAssignment[];
  canManageRoles?: boolean;
  onOpenNewRole: (categoryKey?: string) => void;
  onOpenEditRole: (role: AppRole) => void;
  onCloneRole?: (role: AppRole) => void;
  onDeleteRole: (id: number) => void;
  onNavigateToUsers?: (roleName?: string) => void;
  showToast?: (msg: string, type?: "ok" | "err") => void;
}

export interface MatrixColumn {
  role: AppRole;
  meta: RoleCategoryDefinition;
  categoryRoles: AppRole[];
  customPositions: AppRole[];
  categoryUsers: UserAssignment[];
  totalPositions: number;
  isCategoryDefaultView: boolean;
}

export interface CategoryGroup {
  meta: RoleCategoryDefinition;
  defaultRole: AppRole | null;
  categoryRoles: AppRole[];
  customPositions: AppRole[];
  categoryUsers: UserAssignment[];
  totalPositions: number;
}
