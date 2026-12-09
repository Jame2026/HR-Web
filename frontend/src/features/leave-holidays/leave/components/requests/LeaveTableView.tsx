import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useCallback } from "react";
import type { LeaveRequest } from "../../types";
import type { LeaveTypeOption } from "../../utils/leaveTypeResolver";
import { canUserActOnRequest } from "../../utils/leaveApprovalChain";
import { canUserCancelLeaveRequest } from "../../utils/leaveCancellationEligibility";
import { LeaveTableHeader } from "./LeaveTableHeader";
import { LeaveTableRow } from "./LeaveTableRow";

interface LeaveTableViewProps {
  requests: LeaveRequest[];
  leaveTypes: LeaveTypeOption[];
  canApproveLeave: boolean;
  myEmployeeId: string;
  myDepartment?: string;
  actorRole?: string;
  isSuperAdmin?: boolean;
  isBranchAdmin?: boolean;
  hasRoleApprovalAccess?: boolean;
  hasManagerEndorseAccess?: boolean;
  hasBuAdminEndorseAccess?: boolean;
  isHrReviewer?: boolean;
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onSelectAll: (checked: boolean) => void;
  onOpenApprovalModal: (req: LeaveRequest, action: "approved" | "rejected") => void;
  onOpenCancelModal: (req: LeaveRequest) => void;
  onInspectRequest: (req: LeaveRequest) => void;
  onDeleteRequest?: (req: LeaveRequest) => void;
}

export const LeaveTableView = memo(function LeaveTableView({
  requests,
  leaveTypes,
  canApproveLeave,
  myEmployeeId,
  myDepartment,
  actorRole,
  isSuperAdmin,
  isBranchAdmin,
  hasRoleApprovalAccess,
  hasManagerEndorseAccess,
  hasBuAdminEndorseAccess,
  isHrReviewer,
  selectedIds,
  onToggleSelect,
  onSelectAll,
  onOpenApprovalModal,
  onOpenCancelModal,
  onInspectRequest,
  onDeleteRequest,
}: LeaveTableViewProps) {
  const $ui = useAppUiText();

  const allSelected = requests.length > 0 && selectedIds.size === requests.length;

  return (
    <div className="hidden lg:block overflow-x-auto min-h-[220px]">
      <table className="w-full text-left text-xs border-collapse">
        <LeaveTableHeader
          allSelected={allSelected}
          onSelectAll={onSelectAll}
        />
        <tbody className="divide-y divide-border bg-white">
          {requests.map((r, idx) => {
            const isOwn = r.employee_id === myEmployeeId;
            const canCancel = canUserCancelLeaveRequest({
              request: r,
              myEmployeeId,
              isSuperAdmin,
              isBranchAdmin,
              canApproveLeave,
              hasRoleApprovalAccess,
            });
            const canDelete = r.status === "approved"
              ? Boolean(isSuperAdmin)
              : Boolean(isSuperAdmin || isBranchAdmin || isOwn);
            const { canAct, actionLabel } = canUserActOnRequest({
              request: r,
              myEmployeeId,
              myDepartment,
              actorRole,
              isSuperAdmin,
              isBranchAdmin,
              hasRoleApprovalAccess,
              hasManagerEndorseAccess,
              hasBuAdminEndorseAccess,
              isHrReviewer,
            });

            return (
              <LeaveTableRow
                key={r.id}
                request={r}
                leaveTypes={leaveTypes}
                index={idx}
                isSelected={selectedIds.has(r.id)}
                onToggleSelect={onToggleSelect}
                canAct={canAct}
                actionLabel={actionLabel}
                canCancel={canCancel}
                canDelete={canDelete}
                onInspect={onInspectRequest}
                onApprove={(req) => onOpenApprovalModal(req, "approved")}
                onReject={(req) => onOpenApprovalModal(req, "rejected")}
                onCancel={onOpenCancelModal}
                onDelete={onDeleteRequest}
              />
            );
          })}
        </tbody>
      </table>
    </div>
  );
});
