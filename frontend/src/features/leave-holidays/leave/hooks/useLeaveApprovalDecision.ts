import { useState, useCallback, useRef } from "react";
import { api } from "@/shared/lib/apiClient";
import { canUserActOnRequest } from "../utils/leaveApprovalChain";
import { useLeaveDeletion } from "./useLeaveDeletion";
import { useLeaveCancellation } from "./useLeaveCancellation";
import type { LeaveRequest } from "../types";

interface LeaveDecisionEvaluation {
  state: "pending" | "complete" | "invalid" | "legacy";
  step?: number;
  eligibleStepIds?: string[];
  reason?: string;
}
interface LeaveDecisionState {
  status: string;
  evaluation: LeaveDecisionEvaluation;
}
interface LeaveDecisionResult {
  replayed: boolean;
  action: "endorse" | "approve" | "reject";
  status: string;
}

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
  loadData: (isSilent?: boolean) => Promise<void>;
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
  const processingRef = useRef(false);
  const pendingDecisionRef = useRef<{ requestId: string; actorId?: string; action: "approve" | "reject"; note: string; stepId: string; key: string } | null>(null);

  const handleProcessApproval = useCallback(async () => {
    if (!selectedRequest || processingRef.current) return;
    processingRef.current = true;
    setProcessingApproval(true);
    try {
      const { canAct } = canUserActOnRequest({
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

      const action = isApprove ? "approve" : "reject";
      const note = approvalNote || "";
      let pending = pendingDecisionRef.current;
      if (!pending || pending.requestId !== selectedRequest.id || pending.actorId !== myEmployeeId || pending.action !== action || pending.note !== note) {
        pendingDecisionRef.current = null;
        const state = await api.get<LeaveDecisionState>(`/leaves/${selectedRequest.id}/decision-state`);
        const evaluation = state.evaluation;
        if (evaluation.state === "legacy") {
          setToast({ type: "error", message: "This request has a legacy endorsement and must be reconciled before it can be actioned." });
          return;
        }
        const stepId = evaluation.state === "pending" ? evaluation.eligibleStepIds?.[0] : undefined;
        if (!stepId) {
          setToast({ type: "error", message: evaluation.reason || "You do not have permission to act on this stage." });
          return;
        }
        pending = { requestId: selectedRequest.id, actorId: myEmployeeId, action, note, stepId, key: crypto.randomUUID() };
        pendingDecisionRef.current = pending;
      }

      const result = await api.post<LeaveDecisionResult>(
        `/leaves/${selectedRequest.id}/decision`,
        {
          action: pending.action,
          stepId: pending.stepId,
          note: pending.note,
        },
        { headers: { "Idempotency-Key": pending.key } }
      );
      pendingDecisionRef.current = null;

      const toastMessage =
        result.action === "endorse"
          ? "Step 1: Endorsed. Forwarded to next step for final authorization."
          : result.action === "approve"
            ? `Leave request approved by ${actorName}.`
            : `Leave request rejected by ${actorName}`;

      setToast({
        type: result.action === "reject" ? "error" : "success",
        message: toastMessage,
      });
      setShowApprovalModal(false);
      setApprovalNote("");

      await loadData(true);
    } catch (err: any) {
      setToast({ type: "error", message: err.message || "Failed to process request" });
    } finally {
      processingRef.current = false;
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
