import { useState, useCallback, useRef, useEffect } from "react";
import { api } from "@/shared/lib/apiClient";
import { approvalApi } from "@/features/system-admin-audit/approval-flows/api";
import { canUserActOnRequest } from "../utils/leaveApprovalChain";
import { invalidateLeaveDecisionTrail } from "../services/leaveRequestService";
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
  setRequests?: React.Dispatch<React.SetStateAction<LeaveRequest[]>>;
  loadData: (isSilent?: boolean) => Promise<void>;
  setToast: (toast: { type: "success" | "error" | "info"; message: string } | null) => void;
}

export function useLeaveApprovalDecision(props: UseLeaveApprovalDecisionProps) {
  const {
    actorName, actorRole, myEmployeeId, myDepartment,
    hasRoleApprovalAccess, hasManagerEndorseAccess, hasBuAdminEndorseAccess,
    isHrReviewer,
    isAdmin, isSuperAdmin, isBranchAdmin, requests, setRequests, loadData, setToast,
  } = props;

  const [selectedRequest, setSelectedRequest] = useState<LeaveRequest | null>(null);
  const [approvalNote, setApprovalNote] = useState("");
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [approvalAction, setApprovalAction] = useState<"approved" | "rejected">("approved");
  const [processingApproval, setProcessingApproval] = useState(false);
  const processingRef = useRef(false);
  const pendingDecisionRef = useRef<{ requestId: string; actorId?: string; action: "approve" | "reject"; note: string; stepId: string; key: string } | null>(null);
  const prefetchedStateRef = useRef<{ requestId: string; actorId: string; promise: Promise<LeaveDecisionState> } | null>(null);

  useEffect(() => {
    if (!showApprovalModal || !selectedRequest || !myEmployeeId || selectedRequest.status !== "pending" || selectedRequest.managed_by_global_approval) {
      prefetchedStateRef.current = null;
      return;
    }
    const requestId = selectedRequest.id;
    const promise = api.get<LeaveDecisionState>(`/leaves/${requestId}/decision-state`);
    // Swallow background errors here; handleProcessApproval awaits the promise inside its try/catch.
    promise.catch(() => {});
    prefetchedStateRef.current = { requestId, actorId: myEmployeeId, promise };
  }, [showApprovalModal, selectedRequest, myEmployeeId]);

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

      if (selectedRequest.managed_by_global_approval) {
        const instanceId = selectedRequest.approval_instance_id;
        const version = selectedRequest.approval_decision_version;
        if (!instanceId || version === undefined) {
          setToast({ type: "error", message: "The approval changed. Refresh and try again." });
          return;
        }
        const remark = note.trim() || (isApprove ? "Approved" : "Rejected");
        const { status } = await approvalApi.submitDecision(instanceId, action, remark, version);
        invalidateLeaveDecisionTrail(selectedRequest.id);
        setRequests?.((prev) => prev.map((row) => (row.id === selectedRequest.id ? { ...row, status } : row)));
        const flowMessage = status === "pending"
          ? "Approval step completed. Forwarded to the next approver."
          : status === "approved"
            ? `Leave request approved by ${actorName}.`
            : `Leave request rejected by ${actorName}`;
        setToast({ type: status === "rejected" ? "error" : "success", message: flowMessage });
        setShowApprovalModal(false);
        setApprovalNote("");
        void loadData(true);
        return;
      }
      let pending = pendingDecisionRef.current;
      if (!pending || pending.requestId !== selectedRequest.id || pending.actorId !== myEmployeeId || pending.action !== action || pending.note !== note) {
        pendingDecisionRef.current = null;
        const cached = prefetchedStateRef.current;
        const state = cached && cached.requestId === selectedRequest.id && cached.actorId === myEmployeeId
          ? await cached.promise
          : await api.get<LeaveDecisionState>(`/leaves/${selectedRequest.id}/decision-state`);
        prefetchedStateRef.current = null;
        const evaluation = state.evaluation;
        if (evaluation.state === "legacy" && !isSuperAdmin) {
          setToast({ type: "error", message: "This request has a legacy endorsement and must be reconciled before it can be actioned." });
          return;
        }
        const ownStepId = evaluation.state === "pending" ? evaluation.eligibleStepIds?.[0] : undefined;
        const stepId = ownStepId ?? (isSuperAdmin ? "administrator" : undefined);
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
      invalidateLeaveDecisionTrail(selectedRequest.id);
      setRequests?.((prev) =>
        prev.map((row) => (row.id === selectedRequest.id ? { ...row, status: result.status } : row))
      );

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

      void loadData(true);
    } catch (err: any) {
      prefetchedStateRef.current = null;
      setToast({ type: "error", message: err.message || "Failed to process request" });
    } finally {
      processingRef.current = false;
      setProcessingApproval(false);
    }
  }, [
    selectedRequest, approvalAction, approvalNote, actorName, actorRole,
    myEmployeeId, myDepartment, hasRoleApprovalAccess, hasManagerEndorseAccess,
    hasBuAdminEndorseAccess, isHrReviewer, isAdmin, isSuperAdmin, isBranchAdmin, setRequests, loadData, setToast,
  ]);

  const cancellation = useLeaveCancellation({ actorName, actorRole, setRequests, loadData, setToast });
  const deletion = useLeaveDeletion({
    actorName, actorRole, myEmployeeId, isSuperAdmin, isBranchAdmin, requests, setRequests, loadData, setToast,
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
