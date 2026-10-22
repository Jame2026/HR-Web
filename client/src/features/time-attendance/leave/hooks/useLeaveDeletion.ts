import { useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { logActivity } from "@/lib/audit";
import { getLeaveEmployeeName } from "../utils/leaveDisplayUtils";
import type { LeaveRequest } from "../types";

interface UseLeaveDeletionProps {
  actorName: string;
  actorRole: string;
  myEmployeeId?: string;
  isSuperAdmin?: boolean;
  isBranchAdmin?: boolean;
  requests?: LeaveRequest[];
  loadData: () => Promise<void>;
  setToast: (toast: { type: "success" | "error" | "info"; message: string } | null) => void;
}

export function useLeaveDeletion({
  actorName,
  actorRole,
  myEmployeeId,
  isSuperAdmin,
  isBranchAdmin,
  requests,
  loadData,
  setToast,
}: UseLeaveDeletionProps) {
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
      if (req.status === "approved" && !isSuperAdmin) {
        setToast({ type: "error", message: "Only Super Admin can delete approved leave requests." });
        return;
      }
      if (!window.confirm(`Are you sure you want to delete this ${req.leave_type} leave request?`)) return;
      try {
        const { error } = await supabase
          .from("leave_requests")
          .update({
            deleted_at: new Date().toISOString(),
            deleted_by: actorName,
          })
          .eq("id", req.id);

        if (error) throw error;

        setToast({ type: "success", message: "Leave request deleted successfully." });
        const empName = getLeaveEmployeeName(req.employees);
        logActivity({
          module: "leave",
          action: "deleted",
          entityType: "leave_request",
          entityId: req.id,
          actorName,
          actorRole,
          description: `Deleted ${req.leave_type} leave request for ${empName} (${req.days} days, ${req.start_date} to ${req.end_date})`,
        });
        await loadData();
      } catch (err: any) {
        setToast({ type: "error", message: err.message || "Failed to delete request" });
      }
    },
    [actorName, actorRole, myEmployeeId, isSuperAdmin, isBranchAdmin, loadData, setToast]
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
        const hasApproved = requests?.some((r) => ids.includes(r.id) && r.status === "approved");
        if (hasApproved) {
          setToast({
            type: "error",
            message: "Only Super Admin can delete approved leave requests. Please deselect approved requests.",
          });
          return;
        }
      }
      if (!window.confirm(`Are you sure you want to delete ${ids.length} selected leave request(s)?`)) return;
      try {
        const { error } = await supabase
          .from("leave_requests")
          .update({
            deleted_at: new Date().toISOString(),
            deleted_by: actorName,
          })
          .in("id", ids);

        if (error) throw error;

        setToast({ type: "success", message: `Deleted ${ids.length} leave request(s) successfully.` });
        logActivity({
          module: "leave",
          action: "deleted",
          entityType: "leave_request",
          actorName,
          actorRole,
          description: `Bulk deleted ${ids.length} leave requests`,
        });
        await loadData();
      } catch (err: any) {
        setToast({ type: "error", message: err.message || "Failed to bulk delete requests" });
      }
    },
    [actorName, actorRole, isSuperAdmin, isBranchAdmin, requests, loadData, setToast]
  );

  const handleBulkApprove = useCallback(
    async (ids: string[]) => {
      if (!ids.length) return;
      if (!window.confirm(`Are you sure you want to approve ${ids.length} selected leave request(s)?`)) return;
      try {
        const { error } = await supabase
          .from("leave_requests")
          .update({ status: "approved" })
          .in("id", ids);

        if (error) throw error;

        setToast({ type: "success", message: `Approved ${ids.length} leave request(s).` });
        logActivity({
          module: "leave",
          action: "approved",
          entityType: "leave_request",
          actorName,
          actorRole,
          description: `Bulk approved ${ids.length} leave requests`,
        });
        await loadData();
      } catch (err: any) {
        setToast({ type: "error", message: err.message || "Failed to bulk approve requests" });
      }
    },
    [actorName, actorRole, loadData, setToast]
  );

  return {
    handleDeleteRequest,
    handleBulkDelete,
    handleBulkApprove,
  };
}
