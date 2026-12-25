import { confirmAction, confirmActionWithReason } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { useCallback } from "react";
import { bulkApproveLeaveRequests, bulkDeleteLeaveRequests, deleteLeaveRequest } from "../services/leaveRequestService";
import type { LeaveRequest } from "../types";
import { canDeleteLeaveRequest, isConfirmedLeaveStatus } from "../utils/leaveDisplayUtils";

interface UseLeaveDeletionProps {
  actorName: string;
  actorRole: string;
  myEmployeeId?: string;
  isSuperAdmin?: boolean;
  isBranchAdmin?: boolean;
  requests?: LeaveRequest[];
  setRequests?: React.Dispatch<React.SetStateAction<LeaveRequest[]>>;
  loadData: (isSilent?: boolean) => Promise<void>;
  setToast: (toast: { type: "success" | "error" | "info"; message: string } | null) => void;
}

export function useLeaveDeletion({
  myEmployeeId,
  isSuperAdmin,
  isBranchAdmin,
  requests,
  setRequests,
  loadData,
  setToast,
}: UseLeaveDeletionProps) {
  const deleteWithRollback = useCallback(
    async (ids: string[], remove: () => Promise<unknown>) => {
      const targets = new Set(ids);
      let removed: LeaveRequest[] = [];
      setRequests?.((current) => {
        const matching = current.filter((request) => targets.has(request.id));
        if (matching.length) removed = matching;
        return current.filter((request) => !targets.has(request.id));
      });
      try {
        await remove();
      } catch (error) {
        setRequests?.((current) => {
          const present = new Set(current.map((request) => request.id));
          return [...current, ...removed.filter((request) => !present.has(request.id))]
            .sort((left, right) => (right.created_at || "").localeCompare(left.created_at || ""));
        });
        throw error;
      }
    },
    [setRequests]
  );

  const handleDeleteRequest = useCallback(
    async (req: LeaveRequest) => {
      const isOwn = myEmployeeId ? req.employee_id === myEmployeeId : false;
      if (!isSuperAdmin && !isBranchAdmin && !isOwn) {
        setToast({
          type: "error",
          message: "Supervisors and Head of Departments cannot delete employee leave requests.",
        });
        return;
      }
      if (isConfirmedLeaveStatus(req.status) && !isSuperAdmin) {
        setToast({ type: "error", message: "Only Super Admin can delete approved or recorded leave requests." });
        return;
      }
      if (!canDeleteLeaveRequest(req.status, { isSuperAdmin, isBranchAdmin, isOwn })) {
        setToast({ type: "error", message: appUiText("You can only delete your leave request while it is pending.") });
        return;
      }
      const reason = await confirmActionWithReason({
        message: appUiText("Are you sure you want to delete this {{value0}} leave request?", { value0: (req.leave_type) }),
        reasonLabel: appUiText("Reason for Deleting"),
      });
      if (!reason) return;
      try {
        await deleteWithRollback([req.id], () => deleteLeaveRequest(req.id, reason));

        setToast({ type: "success", message: "Leave request deleted successfully." });
        await loadData(true);
      } catch (err: any) {
        setToast({ type: "error", message: err.message || "Failed to delete request" });
      }
    },
    [myEmployeeId, isSuperAdmin, isBranchAdmin, deleteWithRollback, loadData, setToast]
  );

  const handleBulkDelete = useCallback(
    async (ids: string[]) => {
      if (!ids.length) return;
      if (!isSuperAdmin && !isBranchAdmin) {
        setToast({
          type: "error",
          message: "Supervisors and Head of Departments cannot delete employee leave requests.",
        });
        return;
      }
      if (!isSuperAdmin) {
        const hasProtected = requests?.some((r) => ids.includes(r.id) && isConfirmedLeaveStatus(r.status));
        if (hasProtected) {
          setToast({
            type: "error",
            message: "Only Super Admin can delete approved or recorded leave requests. Please deselect them.",
          });
          return;
        }
      }
      const hasOwnDecided = requests?.some(
        (r) => ids.includes(r.id) && r.employee_id === myEmployeeId
          && !canDeleteLeaveRequest(r.status, { isSuperAdmin, isBranchAdmin, isOwn: true })
      );
      if (hasOwnDecided) {
        setToast({ type: "error", message: appUiText("You can only delete your leave request while it is pending.") });
        return;
      }
      const reason = await confirmActionWithReason({
        message: appUiText("Are you sure you want to delete {{value0}} selected leave request(s)?", { value0: (ids.length) }),
        reasonLabel: appUiText("Reason for Deleting"),
      });
      if (!reason) return;
      try {
        await deleteWithRollback(ids, () => bulkDeleteLeaveRequests(ids, reason));

        setToast({ type: "success", message: `Deleted ${ids.length} leave request(s) successfully.` });
        await loadData(true);
      } catch (err: any) {
        setToast({ type: "error", message: err.message || "Failed to bulk delete requests" });
      }
    },
    [myEmployeeId, isSuperAdmin, isBranchAdmin, requests, deleteWithRollback, loadData, setToast]
  );

  const handleBulkApprove = useCallback(
    async (ids: string[]) => {
      if (!ids.length) return;
      if (!await confirmAction(appUiText("Are you sure you want to approve {{value0}} selected leave request(s)?", { value0: (ids.length) }))) return;
      try {
        await bulkApproveLeaveRequests(ids);

        setToast({ type: "success", message: `Approved ${ids.length} leave request(s).` });
        await loadData(true);
      } catch (err: any) {
        setToast({ type: "error", message: err.message || "Failed to bulk approve requests" });
      }
    },
    [loadData, setToast]
  );

  return {
    handleDeleteRequest,
    handleBulkDelete,
    handleBulkApprove,
  };
}
