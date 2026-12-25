import { memo } from "react";
import type { LeaveRequest } from "../../types";
import type { LeaveTypeOption } from "../../utils/leaveTypeResolver";
import { canUserActOnRequest } from "../../utils/leaveApprovalChain";
import { canVoidLeaveRequest } from "../../utils/leaveCancellationEligibility";
import { canDeleteLeaveRequest } from "../../utils/leaveDisplayUtils";
import { LeaveTableHeader } from "./LeaveTableHeader";
import { LeaveTableRow } from "./LeaveTableRow";

interface LeaveTableViewProps {
  requests: LeaveRequest[];
  leaveTypes: LeaveTypeOption[];
  /** Position of the first row in the filtered list, for continuous numbering. */
  rowOffset: number;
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
  onOpenApprovalModal: (req: LeaveRequest, action: "approved" | "rejected") => void;
  onOpenCancelModal: (req: LeaveRequest) => void;
  onInspectRequest: (req: LeaveRequest) => void;
  onDeleteRequest?: (req: LeaveRequest) => void;
}

export const LeaveTableView = memo(function LeaveTableView({
  requests,
  leaveTypes,
  rowOffset,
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
  onOpenApprovalModal,
  onOpenCancelModal,
  onInspectRequest,
  onDeleteRequest,
}: LeaveTableViewProps) {
  return (
    <div className="hidden overflow-x-auto md:block">
      <table className="w-full min-w-[1040px] border-collapse text-left">
        <LeaveTableHeader />
        <tbody className="bg-white">
          {requests.map((r, idx) => {
            const isOwn = r.employee_id === myEmployeeId;
            const canVoid = canVoidLeaveRequest(r, myEmployeeId, isSuperAdmin);
            const canDelete = canDeleteLeaveRequest(r.status, { isSuperAdmin, isBranchAdmin, isOwn });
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
                rowNumber={rowOffset + idx + 1}
                canAct={canAct}
                actionLabel={actionLabel}
                canVoid={canVoid}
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
