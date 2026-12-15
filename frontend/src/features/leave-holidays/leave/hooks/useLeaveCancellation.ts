import { useState, useCallback, useRef } from "react";
import { cancelLeaveRequest, invalidateLeaveDecisionTrail } from "../services/leaveRequestService";
import type { LeaveRequest } from "../types";

interface UseLeaveCancellationProps {
  actorName: string;
  actorRole: string;
  setRequests?: React.Dispatch<React.SetStateAction<LeaveRequest[]>>;
  loadData: (isSilent?: boolean) => Promise<void>;
  setToast: (toast: { type: "success" | "error" | "info"; message: string } | null) => void;
}

export function useLeaveCancellation({
  setRequests,
  loadData,
  setToast,
}: UseLeaveCancellationProps) {
  const [cancelTargetRequest, setCancelTargetRequest] = useState<LeaveRequest | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [processingCancel, setProcessingCancel] = useState(false);
  const cancellingRef = useRef(false);

  const handleCancelRequest = useCallback(async () => {
    if (!cancelTargetRequest || cancellingRef.current) return;
    cancellingRef.current = true;
    setProcessingCancel(true);
    try {
      // The server appends the cancellation note to the reason and writes the audit entry.
      const updated = await cancelLeaveRequest(cancelTargetRequest.id, cancelReason.trim());
      invalidateLeaveDecisionTrail(cancelTargetRequest.id);
      setRequests?.((prev) =>
        prev.map((row) =>
          row.id === cancelTargetRequest.id
            ? { ...row, status: updated?.status || "cancelled", reason: updated?.reason ?? row.reason }
            : row
        )
      );

      setToast({ type: "success", message: "Leave request cancelled." });
      setShowCancelModal(false);
      setCancelTargetRequest(null);
      setCancelReason("");
      void loadData(true);
    } catch (err: any) {
      setToast({ type: "error", message: err.message || "Failed to cancel request" });
    } finally {
      cancellingRef.current = false;
      setProcessingCancel(false);
    }
  }, [cancelTargetRequest, cancelReason, setRequests, loadData, setToast]);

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
