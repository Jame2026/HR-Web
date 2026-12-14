import { useState, useCallback } from "react";
import { cancelLeaveRequest } from "../services/leaveRequestService";
import type { LeaveRequest } from "../types";

interface UseLeaveCancellationProps {
  actorName: string;
  actorRole: string;
  loadData: (isSilent?: boolean) => Promise<void>;
  setToast: (toast: { type: "success" | "error" | "info"; message: string } | null) => void;
}

export function useLeaveCancellation({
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
      // The server appends the cancellation note to the reason and writes the audit entry.
      await cancelLeaveRequest(cancelTargetRequest.id, cancelReason.trim());

      setToast({ type: "success", message: "Leave request cancelled." });
      setShowCancelModal(false);
      setCancelTargetRequest(null);
      setCancelReason("");
      await loadData(true);
    } catch (err: any) {
      setToast({ type: "error", message: err.message || "Failed to cancel request" });
    } finally {
      setProcessingCancel(false);
    }
  }, [cancelTargetRequest, cancelReason, loadData, setToast]);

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
