import { RecordStatus } from "@/features/attendance-scheduling/attendance-logs/components/requestAppearance";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { LeaveRequest } from "../../types";
import {
  extractReasonAndRemark,
  formatDateTime,
  formatDMY,
  formatLeaveApprovalLine,
  formatLeaveDays,
  getLeaveEmployeeName,
  isConfirmedLeaveStatus,
  leaveStatusStyle,
} from "../../utils/leaveDisplayUtils";
import { canUserActOnRequest } from "../../utils/leaveApprovalChain";
import { canUserCancelLeaveRequest } from "../../utils/leaveCancellationEligibility";
import { resolveLeaveType, type LeaveTypeOption } from "../../utils/leaveTypeResolver";
import { safeLeaveColor } from "../../utils/leaveTypeStyle";
import { getLeaveDecisionNotes, withoutClosingNote } from "../../utils/leaveDecisionNotes";
import { EmployeeAvatar } from "./EmployeeAvatar";
import { LeaveDecisionNotes } from "./LeaveDecisionNotes";
import { LeaveRowActionsDropdown } from "./LeaveRowActionsDropdown";

interface LeaveCardViewProps {
  requests: LeaveRequest[];
  leaveTypes: LeaveTypeOption[];
  /** Position of the first card in the filtered list, for continuous numbering. */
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

/** Mobile renderer: the table becomes one card per request below 768px. */
export const LeaveCardView = memo(function LeaveCardView({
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
}: LeaveCardViewProps) {
  const $ui = useAppUiText();

  return (
    <div className="mt-5 space-y-2.5 pb-4 md:hidden">
      {requests.map((r, idx) => {
        const type = resolveLeaveType(r.leave_type, leaveTypes);
        const typeColor = safeLeaveColor(type.color);
        const status = leaveStatusStyle(r.status);
        const { cleanReason, cleanRemark } = extractReasonAndRemark(r.reason, r.remark);
        const reason = withoutClosingNote(cleanReason) || "—";
        const isDecided = r.status !== "pending" && getLeaveDecisionNotes(r).length > 0;
        const empName = getLeaveEmployeeName(r.employees);
        const bioId = r.employees?.biometric_user_id || r.employees?.employee_code || "";
        const isRecorded = r.status === "recorded";
        const approverName = isRecorded || isDecided ? "" : formatLeaveApprovalLine(r, $ui);
        const recorderName = isRecorded ? (r.recorded_by || "—") : "";
        const isOwn = r.employee_id === myEmployeeId;
        const canCancel = canUserCancelLeaveRequest({
          request: r,
          myEmployeeId,
          isSuperAdmin,
          isBranchAdmin,
          canApproveLeave,
          hasRoleApprovalAccess,
        });
        const canDelete = isConfirmedLeaveStatus(r.status)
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
          <article
            key={r.id}
            id={`leave-request-mobile-${r.id}`}
            className="rounded-xl border border-border bg-card p-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="min-w-0 truncate text-[11px] tabular-nums text-muted-foreground">
                {$ui("No.")} {rowOffset + idx + 1} · {formatDMY(r.start_date)} · {formatLeaveDays(r.days)}
              </p>
              <RecordStatus {...status} compact />
            </div>

            <div className="mt-2.5 flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <EmployeeAvatar employee={r.employees} size={36} />
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-foreground">{empName}</p>
                  {bioId && <p className="text-[11px] tabular-nums text-muted-foreground">{$ui("ID")} {bioId}</p>}
                </div>
              </div>

              <LeaveRowActionsDropdown
                request={r}
                canAct={canAct}
                actionLabel={actionLabel}
                canCancel={canCancel}
                canDelete={canDelete}
                buttonClassName="h-11 w-11"
                onInspect={onInspectRequest}
                onApprove={(req) => onOpenApprovalModal(req, "approved")}
                onReject={(req) => onOpenApprovalModal(req, "rejected")}
                onCancel={onOpenCancelModal}
                onDelete={onDeleteRequest}
              />
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[12px]">
              <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-[2px]" style={{ backgroundColor: typeColor }} />
              <span className="font-medium text-foreground">{type.name}</span>
              {type.khmerName && (
                <span className="text-muted-foreground" lang="km">· {type.khmerName}</span>
              )}
            </div>

            <div className="mt-2.5 space-y-1 border-t border-border pt-2.5">
              <p className="truncate text-[12px] text-foreground" title={reason}>{reason}</p>
              <LeaveDecisionNotes request={r} />
              <p className="text-[11px] tabular-nums text-muted-foreground">{$ui("Requested")} {formatDateTime(r.created_at)}</p>
              {(cleanRemark !== "—" || approverName || isRecorded) && (
                <p className="break-words text-[11px] text-muted-foreground">
                  {$ui("Remark")}: {cleanRemark}
                  {approverName ? ` · ${approverName}` : ""}
                  {isRecorded ? ` · ${recorderName}` : ""}
                </p>
              )}
            </div>

            {canAct && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onOpenApprovalModal(r, "approved")}
                  className="h-11 rounded-lg bg-primary px-3 text-[13px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                >
                  {actionLabel || $ui("Approve")}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenApprovalModal(r, "rejected")}
                  className="h-11 rounded-lg border border-border bg-card px-3 text-[13px] font-semibold text-foreground transition-colors hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                >
                  {$ui("Reject")}
                </button>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
});
