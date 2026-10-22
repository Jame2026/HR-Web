import { useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { logActivity } from "@/lib/audit";
import { getLeaveEmployeeName } from "../utils/leaveDisplayUtils";
import type { LeaveRequest } from "../types";

interface UseLeaveCancellationProps {
  actorName: string;
  actorRole: string;
  loadData: () => Promise<void>;
  setToast: (toast: { type: "success" | "error" | "info"; message: string } | null) => void;
}

export function useLeaveCancellation({
  actorName,
  actorRole,
  loadData,
  setToast,
}: UseLeaveCancellationProps) {
  const [cancelTargetRequest, setCancelTargetRequest] = useState<LeaveRequest | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [processingCancel, setProcessingCancel] = useState(false);

  const handleCancelRequest = useCallback(async () => {
    if (!cancelTargetRequest) return;
    setProcessingCancel(true);
    try {
      const combinedReason = cancelReason.trim()
        ? `${cancelTargetRequest.reason || ""}\n\n[Cancelled by employee: ${cancelReason.trim()}]`.trim()
        : cancelTargetRequest.reason;

      const { error } = await supabase
        .from("leave_requests")
        .update({ status: "cancelled", reason: combinedReason })
        .eq("id", cancelTargetRequest.id);

      if (error) throw error;

      setToast({ type: "success", message: "Leave request cancelled." });
      setShowCancelModal(false);
      setCancelTargetRequest(null);
      setCancelReason("");
      const empName = getLeaveEmployeeName(cancelTargetRequest.employees);
      logActivity({
        module: "leave",
        action: "cancelled" as any,
        entityType: "leave_request",
        entityId: cancelTargetRequest.id,
        actorName,
        actorRole,
        description: `Cancelled ${cancelTargetRequest.leave_type} leave request for ${empName} (${cancelTargetRequest.days} days)`,
      });
      await loadData();
    } catch (err: any) {
      setToast({ type: "error", message: err.message || "Failed to cancel request" });
    } finally {
      setProcessingCancel(false);
    }
  }, [cancelTargetRequest, cancelReason, actorName, actorRole, loadData, setToast]);

  return {
    cancelTargetRequest,
    setCancelTargetRequest,
    cancelReason,
    setCancelReason,
    showCancelModal,
    setShowCancelModal,
    processingCancel,
    handleCancelRequest,
  };
}
