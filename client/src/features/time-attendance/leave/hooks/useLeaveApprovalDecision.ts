import { useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { logActivity } from "@/lib/audit";
import {
  notifyLeaveManagerEndorsed,
  notifyLeaveFinalDecision,
} from "../services/leaveNotificationService";
import { canUserActOnRequest } from "../utils/leaveApprovalChain";
import { getLeaveEmployeeName } from "../utils/leaveDisplayUtils";
import { useLeaveDeletion } from "./useLeaveDeletion";
import { useLeaveCancellation } from "./useLeaveCancellation";
import type { LeaveRequest } from "../types";

interface UseLeaveApprovalDecisionProps {
  actorName: string;
  actorRole: string;
  myEmployeeId?: string;
  myDepartment?: string;
  canApproveLeave?: boolean;
  isAdmin?: boolean;
  isSuperAdmin?: boolean;
  isBranchAdmin?: boolean;
  hasRoleApprovalAccess?: boolean;
  hasManagerEndorseAccess?: boolean;
  hasBuAdminEndorseAccess?: boolean;
  isHrReviewer?: boolean;
  requests?: LeaveRequest[];
  loadData: () => Promise<void>;
  setToast: (toast: { type: "success" | "error" | "info"; message: string } | null) => void;
}

export function useLeaveApprovalDecision(props: UseLeaveApprovalDecisionProps) {
  const {
    actorName, actorRole, myEmployeeId, myDepartment,
    hasRoleApprovalAccess, hasManagerEndorseAccess, hasBuAdminEndorseAccess,
    isHrReviewer,
    isAdmin, isSuperAdmin, isBranchAdmin, requests, loadData, setToast,
  } = props;

  const [selectedRequest, setSelectedRequest] = useState<LeaveRequest | null>(null);
  const [approvalNote, setApprovalNote] = useState("");
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [approvalAction, setApprovalAction] = useState<"approved" | "rejected">("approved");
  const [processingApproval, setProcessingApproval] = useState(false);

  const handleProcessApproval = useCallback(async () => {
    if (!selectedRequest) return;
    setProcessingApproval(true);
    try {
      const { canAct, actionLabel } = canUserActOnRequest({
        request: selectedRequest,
        myEmployeeId,
        myDepartment,
        actorRole,
        hasRoleApprovalAccess,
        hasManagerEndorseAccess,
        hasBuAdminEndorseAccess,
        isAdmin,
        isSuperAdmin,
        isBranchAdmin,
        isHrReviewer,
      });

      if (!canAct) {
        setToast({
          type: "error",
          message: "Unauthorized: You do not have permission to act on this stage.",
        });
        setProcessingApproval(false);
        return;
      }

      const isApprove = approvalAction === "approved";
      let finalStatus: "pending" | "approved" | "rejected" = approvalAction;
      let stageTag = "";
      let toastMessage = "";
      const empName = getLeaveEmployeeName(selectedRequest.employees);

      if (!isApprove) {
        finalStatus = "rejected";
        stageTag = `\n\n[Stage: Rejected by ${actorName} (${actorRole})]${approvalNote ? `\n[Reject Reason: ${approvalNote}]` : ""}`;
        toastMessage = `Leave request rejected by ${actorName}`;
      } else if (actionLabel === "Endorse" || actionLabel === "BU Admin Endorse") {
        finalStatus = "pending";
        stageTag = `\n\n[Stage: Step 1 Endorsed by ${actorName} (${actorRole})]${approvalNote ? `\n[Note: ${approvalNote}]` : ""}`;
        toastMessage = "Step 1: Endorsed. Forwarded to next step for final authorization.";
      } else {
        finalStatus = "approved";
        stageTag = `\n\n[Stage: Approved by ${actorName} (${actorRole})]${approvalNote ? `\n[Approval Note: ${approvalNote}]` : ""}`;
        toastMessage = `Leave request approved by ${actorName}.`;
      }

      const { error } = await supabase
        .from("leave_requests")
        .update({
          status: finalStatus,
          reason: `${selectedRequest.reason || ""}${stageTag}`.trim(),
        })
        .eq("id", selectedRequest.id);

      if (error) throw error;

      setToast({
        type: finalStatus === "rejected" ? "error" : "success",
        message: toastMessage,
      });
      setShowApprovalModal(false);
      setApprovalNote("");

      logActivity({
        module: "leave",
        action: finalStatus,
        entityType: "leave_request",
        entityId: selectedRequest.id,
        actorName,
        actorRole,
        description: `${toastMessage} for ${empName} (${selectedRequest.days} days)`,
      });

      if (isApprove && finalStatus === "pending") {
        await notifyLeaveManagerEndorsed({
          request: selectedRequest,
          managerName: actorName,
          managerRole: actorRole,
          note: approvalNote,
          isBuAdminEndorsement: actionLabel === "BU Admin Endorse",
        });
      } else {
        await notifyLeaveFinalDecision({
          request: selectedRequest,
          approverName: actorName,
          approverRole: actorRole,
          isApproved: isApprove,
          note: approvalNote,
        });
      }

      await (loadData as any)(true);
    } catch (err: any) {
      setToast({ type: "error", message: err.message || "Failed to process request" });
    } finally {
      setProcessingApproval(false);
    }
  }, [
    selectedRequest, approvalAction, approvalNote, actorName, actorRole,
    myEmployeeId, myDepartment, hasRoleApprovalAccess, hasManagerEndorseAccess,
    hasBuAdminEndorseAccess, isHrReviewer, isAdmin, isSuperAdmin, isBranchAdmin, loadData, setToast,
  ]);

  const cancellation = useLeaveCancellation({ actorName, actorRole, loadData, setToast });
  const deletion = useLeaveDeletion({
    actorName, actorRole, myEmployeeId, isSuperAdmin, isBranchAdmin, requests, loadData, setToast,
  });

  return {
    selectedRequest,
    setSelectedRequest,
    approvalNote,
    setApprovalNote,
    showApprovalModal,
    setShowApprovalModal,
    approvalAction,
    setApprovalAction,
    processingApproval,
    handleProcessApproval,
    ...cancellation,
    ...deletion,
  };
}
