import type { LeaveApprovalFlowStep } from "@/features/time-attendance/leave/services/leaveApprovalGroupService";

export interface BranchApprovalFlowSectionProps {
  branchId: string;
  branchName?: string;
  canManage: boolean;
}

export interface BranchApprovalFlowHeaderProps {
  branchName: string;
  canManage: boolean;
  onResetDefault: () => void;
  onSave: () => void;
}

export interface BranchApprovalFlowTableProps {
  steps: LeaveApprovalFlowStep[];
  canManage: boolean;
  onAddStep: () => void;
  onEditStep: (index: number) => void;
  onDeleteStep: (index: number) => void;
}

export interface BranchApprovalFlowApplyToProps {
  branchName: string;
}
