import type { Branch, Employee } from "../../types";

export type DrawerTabType = "profile" | "operations" | "staff";

export interface BranchDetailDrawerProps {
  branch: Branch | null;
  employees: Employee[];
  deptGroups: Record<string, Employee[]>;
  empLoading: boolean;
  canManage: boolean;
  isAdmin: boolean;
  isSuperAdmin?: boolean;
  userBranchId?: string | null;
  onClose: () => void;
  onOpenEditModal: (branch: Branch) => void;
  onDeleteBranch: (branch: Branch) => void;
  onToggleStatus: (branch: Branch) => void;
}

export interface BranchDrawerHeroProps {
  branch: Branch;
  deptGroups: Record<string, Employee[]>;
  canManageThisBranch: boolean;
  isAdmin: boolean;
  onOpenEditModal: (branch: Branch) => void;
  onDeleteBranch: (branch: Branch) => void;
  onClose: () => void;
}

export interface BranchDrawerTabsProps {
  activeTab: DrawerTabType;
  setActiveTab: (tab: DrawerTabType) => void;
  employeeCount: number;
}

export interface BranchOperationsTabProps {
  branch: Branch;
  canManageThisBranch: boolean;
  onOpenEditModal: (branch: Branch) => void;
  onToggleStatus: (branch: Branch) => void;
}
