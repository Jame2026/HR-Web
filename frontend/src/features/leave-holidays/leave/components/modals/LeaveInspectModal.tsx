import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { createPortal } from "react-dom";
import type { LeaveRequest, LeaveTypeBalanceStats } from "../../types";
import { canUserActOnRequest } from "../../utils/leaveApprovalChain";
import { canUserCancelLeaveRequest } from "../../utils/leaveCancellationEligibility";
import { LeaveDetailStatCards } from "../detail/LeaveDetailStatCards";
import { LeaveDetailEmployeeInfo } from "../detail/LeaveDetailEmployeeInfo";
import { LeaveDetailTypeInfo } from "../detail/LeaveDetailTypeInfo";
import { LeaveDetailApproversInfo } from "../detail/LeaveDetailApproversInfo";
import { LeaveDetailAttachmentSection } from "../detail/LeaveDetailAttachmentSection";

interface LeaveInspectModalProps {
  inspectRequest: LeaveRequest | null;
  onClose: () => void;
  canApproveLeave?: boolean;
  myEmployeeId?: string;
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
  onOpenFlowSettings?: () => void;
  getLeaveTypeStats?: (empId: string, type: string) => LeaveTypeBalanceStats;
}

export const LeaveInspectModal = memo(function LeaveInspectModal({
  inspectRequest,
  onClose,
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
  onOpenFlowSettings,
  getLeaveTypeStats,
}: LeaveInspectModalProps) {
  const $ui = useAppUiText();
  if (!inspectRequest) return null;

  const canCancel = canUserCancelLeaveRequest({
    request: inspectRequest,
    myEmployeeId,
    isSuperAdmin,
    isBranchAdmin,
    canApproveLeave: _canApproveLeave,
    hasRoleApprovalAccess,
  });
  const { canAct, actionLabel } = canUserActOnRequest({
    request: inspectRequest,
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

  return createPortal(
    <div
      className="fixed inset-0 z-[100] bg-[#f8fafc] dark:bg-slate-950 overflow-y-auto px-3.5 sm:px-5 lg:px-7 pb-28 sm:pb-8 font-sans"
      style={{
        paddingTop: "max(env(safe-area-inset-top, 0px), 52px)",
      }}
    >
      <div className="max-w-3xl mx-auto space-y-3.5 sm:space-y-4">
        {/* Top Header matching reference */}
        <div className="flex items-center justify-between pb-3 border-b border-border">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-accent border border-border rounded-xl text-xs font-bold text-foreground shadow-2xs transition-colors cursor-pointer shrink-0"
          >
            <i className="ri-arrow-left-line text-sm" />
            <span>{$ui("Back")}</span>
          </button>
          <h1 className="text-base sm:text-lg font-bold text-foreground tracking-tight text-center flex-1 pr-16 truncate">{$ui("View Leave Detail")}</h1>
        </div>

        {/* 1. Top Stat Cards (Entitlement, Used, Available) */}
        <LeaveDetailStatCards
          request={inspectRequest}
          getLeaveTypeStats={getLeaveTypeStats}
        />

        {/* 2. Employee Info */}
        <LeaveDetailEmployeeInfo request={inspectRequest} />

        {/* 3. Leave Type Info */}
        <LeaveDetailTypeInfo request={inspectRequest} />

        {/* 4. Approvers Info */}
        <LeaveDetailApproversInfo
          request={inspectRequest}
          onOpenFlowSettings={onOpenFlowSettings}
        />

        {/* 5. Attachment Info */}
        <LeaveDetailAttachmentSection request={inspectRequest} />

        {/* Action Controls for Approvers / Owner */}
        {(canAct || canCancel) && (
          <div className="bg-white rounded-xl border border-border p-4 shadow-2xs flex items-center justify-end gap-2.5">
            {canAct && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenApprovalModal(inspectRequest, "approved");
                  }}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-xs transition-colors cursor-pointer"
                >
                  {actionLabel || $ui("Approve")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenApprovalModal(inspectRequest, "rejected");
                  }}
                  className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold rounded-lg transition-colors cursor-pointer"
                >{$ui("Reject")}</button>
              </>
            )}

            {canCancel && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCancelModal(inspectRequest);
                }}
                className="px-4 py-2 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 text-xs font-bold rounded-lg transition-colors cursor-pointer"
              >{$ui("Cancel Leave")}</button>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
});
