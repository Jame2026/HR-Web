import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { LeaveRequest } from "../../types";
import { formatLeaveDateRange } from "../../dateUtils";
import {
  getLeaveEmployeeName,
  getLeaveEmployeeInitials,
  extractReasonAndRemark,
} from "../../utils/leaveDisplayUtils";
import { canUserActOnRequest } from "../../utils/leaveApprovalChain";
import { canUserCancelLeaveRequest } from "../../utils/leaveCancellationEligibility";
import { resolveLeaveType, type LeaveTypeOption } from "../../utils/leaveTypeResolver";
import { safeLeaveColor } from "../../utils/leaveTypeStyle";

interface LeaveCardViewProps {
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
  onOpenApprovalModal: (req: LeaveRequest, action: "approved" | "rejected") => void;
  onOpenCancelModal: (req: LeaveRequest) => void;
  onInspectRequest: (req: LeaveRequest) => void;
  onDeleteRequest?: (req: LeaveRequest) => void;
}

export const LeaveCardView = memo(function LeaveCardView({
  requests,
  leaveTypes,
  canApproveLeave: _canApproveLeave,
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
    <div className="lg:hidden space-y-3">
      {requests.map((r, idx) => {
        const typeInfo = resolveLeaveType(r.leave_type, leaveTypes);
        const typeColor = safeLeaveColor(typeInfo.color);
        const approver = r.approvers?.[0] ?? null;
        const reqCode = `REQ-${idx + 100}`;
        const isOwn = r.employee_id === myEmployeeId;
        const canCancel = canUserCancelLeaveRequest({
          request: r,
          myEmployeeId,
          isSuperAdmin,
          isBranchAdmin,
          canApproveLeave: _canApproveLeave,
          hasRoleApprovalAccess,
        });
        const canDelete = r.status === "approved"
          ? Boolean(isSuperAdmin)
          : Boolean(isSuperAdmin || isBranchAdmin || isOwn);
        
        const empName = getLeaveEmployeeName(r.employees);
        const deptName = r.employees?.department || "General";
        const initials = getLeaveEmployeeInitials(r.employees);

        const { canAct, actionLabel } = canUserActOnRequest({
          request: r, myEmployeeId, myDepartment, actorRole,
          isSuperAdmin, isBranchAdmin, hasRoleApprovalAccess,
          hasManagerEndorseAccess, hasBuAdminEndorseAccess,
          isHrReviewer,
        });

        const statusStyle = r.status === "pending"
          ? { bg: "bg-amber-50 text-amber-700 border-amber-200/90", dot: "bg-amber-500", label: "Pending" }
          : r.status === "approved"
          ? { bg: "bg-emerald-50 text-emerald-700 border-emerald-200/90", dot: "bg-emerald-500", label: "Approved" }
          : r.status === "rejected"
          ? { bg: "bg-rose-50 text-rose-700 border-rose-200/90", dot: "bg-rose-500", label: "Rejected" }
          : { bg: "bg-muted text-foreground border-border", dot: "bg-slate-400", label: "Cancelled" };

        const { cleanReason, cleanRemark } = extractReasonAndRemark(r.reason, r.remark);

        return (
          <div
            key={r.id}
            id={`leave-request-card-${r.id}`}
            className="bg-white rounded-xl border border-border shadow-2xs p-3 sm:p-3.5 space-y-2 hover:shadow-xs transition-all cursor-pointer"
            onClick={() => onInspectRequest(r)}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                {r.employees?.avatar_url ? (
                  <img src={r.employees.avatar_url} alt={empName} className="w-8 h-8 rounded-full object-cover border border-border shrink-0" />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-muted border border-border text-foreground font-bold text-[10px] flex items-center justify-center shrink-0">
                    {initials}
                  </div>
                )}
                <div className="min-w-0">
                  <h3 className="font-bold text-foreground text-xs sm:text-[13px] leading-tight truncate">{empName}</h3>
                  <p className="text-[9px] sm:text-[10px] font-bold tracking-wider text-muted-foreground uppercase mt-0.2 truncate">{deptName}</p>
                </div>
              </div>

              <div className="shrink-0">
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-semibold border shadow-2xs ${statusStyle.bg}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${statusStyle.dot}`} />
                  <span>{$ui(statusStyle.label)}</span>
                </span>
              </div>
            </div>

            <div
              className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-2.5 py-1.5 rounded-lg border"
              style={{ backgroundColor: `${typeColor}14`, borderColor: `${typeColor}55` }}
            >
              <span className="min-w-0 font-bold text-[11px] sm:text-xs flex items-center gap-1.5" style={{ color: typeColor }}>
                <i className="ri-sun-line text-xs shrink-0" />
                <span className="break-words">{typeInfo.name} ({typeInfo.code})</span>
              </span>
              <span className="font-bold text-[11px] sm:text-xs text-foreground">
                {r.days} {r.days === 1 ? $ui("day") : $ui("days")} ({formatLeaveDateRange(r.start_date, r.end_date)})
              </span>
            </div>

            {cleanReason && cleanReason !== "—" && (
              <p className="text-[11px] sm:text-xs text-foreground italic leading-relaxed pt-0.2 line-clamp-2">{$ui("&ldquo;")}{cleanReason}{$ui("&rdquo;")}</p>
            )}

            {approver && (
              <p className="text-[10.5px] text-muted-foreground">
                {$ui("Approver")}{": "}
                <span className="font-medium text-foreground">{approver.name}</span>
              </p>
            )}

            {cleanRemark && cleanRemark !== "—" && (
              <div className="text-[10.5px] text-muted-foreground bg-muted border border-border rounded-md px-2 py-1">
                <span className="font-semibold text-foreground">{$ui("Remark:")}</span> {cleanRemark}
              </div>
            )}

            <div className="border-t border-border pt-2 flex items-center justify-between gap-2" onClick={(e) => e.stopPropagation()}>
              <span className="text-[10px] font-mono font-medium text-muted-foreground tracking-wider">{reqCode}</span>

              <div className="flex items-center gap-1.5">
                {canAct && (
                  <>
                    <button type="button" onClick={() => onOpenApprovalModal(r, "approved")} className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold rounded-lg transition-colors cursor-pointer shadow-2xs">
                      {actionLabel}
                    </button>
                    <button type="button" onClick={() => onOpenApprovalModal(r, "rejected")} className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer">{$ui("Reject")}</button>
                  </>
                )}

                {canCancel && (
                  <button type="button" onClick={() => onOpenCancelModal(r)} className="px-3 py-1 bg-muted hover:bg-slate-200 text-foreground text-[11px] font-semibold rounded-lg transition-colors cursor-pointer shadow-2xs">{$ui("Cancel")}</button>
                )}

                {canDelete && onDeleteRequest && (
                  <button type="button" onClick={() => onDeleteRequest(r)} className="p-1 text-muted-foreground hover:text-rose-600 transition-colors cursor-pointer" title={$ui("Delete Request")}>
                    <i className="ri-delete-bin-line text-xs" />
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
});
