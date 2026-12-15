import { useCallback, useEffect, useMemo, useState } from "react";
import { uiText as appUiText } from "@/i18n/ui-text";
import { toast } from "@/components/Toast";
import { approvalApi } from "@/features/system-admin-audit/approval-flows/api";
import { approveTimeRequest, deleteTimeRequest, fetchTimeRequests, rejectTimeRequest } from "../services/timeRequestService";
import type { TimeRequest } from "../types";
import type { useAttendance } from "./useAttendance";

type AttendanceState = ReturnType<typeof useAttendance>;

interface TimeRequestPermissions {
  isSuperAdmin: boolean;
  isAdmin: boolean;
  isLineManager: boolean;
}

interface TimeRequestOptions extends TimeRequestPermissions {
  canViewAll: boolean;
  userBranchId: AttendanceState["userBranchId"];
  myEmployee: AttendanceState["data"]["myEmployee"];
  fetchData: AttendanceState["data"]["fetchData"];
}

/**
 * Choose the approval actor label; the API independently checks permissions.
 */
export function getTimeRequestApprovalRole({ isSuperAdmin, isAdmin, isLineManager }: TimeRequestPermissions): string {
  if (isSuperAdmin) return "super_admin";
  if (isAdmin) return "admin";
  if (isLineManager) return "line_manager";
  return "supervisor";
}

/**
 * Choose the creation actor label without granting permissions.
 */
export function getTimeRequestCreationRole(isSuperAdmin: boolean, isAdmin: boolean): string {
  if (isSuperAdmin) return "super_admin";
  if (isAdmin) return "admin";
  return "hr_admin";
}

/**
 * Manage request loading and mutations; refresh attendance after approval.
 */
export function useAttendanceTimeRequests({
  canViewAll, userBranchId, myEmployee, fetchData, isSuperAdmin, isAdmin, isLineManager,
}: TimeRequestOptions) {
  const [timeRequests, setTimeRequests] = useState<TimeRequest[]>([]);
  const [filteredTimeRequests, setFilteredTimeRequests] = useState<TimeRequest[] | null>(null);
  const [timeRequestsLoading, setTimeRequestsLoading] = useState(false);

  /**
   * Reload branch-scoped requests, retaining the previous list if loading fails.
   */
  const loadTimeRequests = useCallback(async () => {
    setTimeRequestsLoading(true);
    try {
      const requests = await fetchTimeRequests({ branchId: canViewAll ? undefined : userBranchId });
      setTimeRequests(requests);
    } catch (error) {
      console.error("Failed to load time requests:", error);
    } finally {
      setTimeRequestsLoading(false);
    }
  }, [canViewAll, userBranchId]);

  /**
   * Reload requests when the fetcher's branch scope changes.
   */
  useEffect(() => {
    loadTimeRequests();
  }, [loadTimeRequests]);

  /**
   * Refresh attendance and requests with feedback; this does not directly sync a device.
   */
  const handleSyncFromDevice = useCallback(async () => {
    toast(appUiText("Syncing Device Logs"), appUiText("Fetching latest attendance entries and biometric records..."), "info");
    try {
      await fetchData();
      await loadTimeRequests();
      toast(appUiText("Sync Complete"), appUiText("Attendance records and time requests are up to date."), "success");
    } catch (error: any) {
      toast(appUiText("Sync Failed"), error.message || appUiText("Failed to sync device records."), "error");
    }
  }, [fetchData, loadTimeRequests]);

  /**
   * Count pending requests visible to the current user.
   */
  const pendingTimeRequestsCount = useMemo(() => timeRequests.filter((request) => request.status === "pending").length, [timeRequests]);

  const decideGlobalTimeRequest = useCallback(async (request: TimeRequest, action: "approve" | "reject", remark: string) => {
    try {
      if (!request.approval_instance_id || request.approval_decision_version === undefined) {
        throw new Error(appUiText("The approval changed. Refresh and try again."));
      }
      const { status } = await approvalApi.submitDecision(request.approval_instance_id, action, remark, request.approval_decision_version);
      setTimeRequests(previous => previous.map(row => row.id === request.id
        ? { ...row, status, approval_decision_version: undefined }
        : row));
      return { ...request, status, approval_decision_version: undefined };
    } finally {
      await loadTimeRequests();
    }
  }, [loadTimeRequests]);

  /**
   * Approve the request, then reload requests and attendance.
   */
  const handleApproveTimeRequest = useCallback(async (request: TimeRequest, remark: string) => {
    if (request.approval_instance_id) {
      const updated = await decideGlobalTimeRequest(request, "approve", remark);
      if (updated.status === "approved") await fetchData();
      return updated;
    }
    const approverName = myEmployee ? (myEmployee.display_name || `${myEmployee.first_name} ${myEmployee.last_name}`) : "Administrator";
    const approverId = myEmployee?.id || "system-admin";
    const actorRole = getTimeRequestApprovalRole({ isSuperAdmin, isAdmin, isLineManager });
    const updated = await approveTimeRequest({ request, approverEmployeeId: approverId, approverName, actorRole, remark });
    await loadTimeRequests();
    if (updated.status === "approved") await fetchData();
    return updated;
  }, [myEmployee, isSuperAdmin, isAdmin, isLineManager, loadTimeRequests, fetchData, decideGlobalTimeRequest]);

  /**
   * Submit a rejection reason and reload requests on success.
   */
  const handleRejectTimeRequest = useCallback(async (request: TimeRequest, reason: string) => {
    if (request.approval_instance_id) {
      await decideGlobalTimeRequest(request, "reject", reason);
      return;
    }
    const approverName = myEmployee ? (myEmployee.display_name || `${myEmployee.first_name} ${myEmployee.last_name}`) : "Administrator";
    const approverId = myEmployee?.id || "system-admin";
    const actorRole = getTimeRequestApprovalRole({ isSuperAdmin, isAdmin, isLineManager });
    await rejectTimeRequest({ requestId: request.id, approverEmployeeId: approverId, rejectionReason: reason, approverName, actorRole });
    await loadTimeRequests();
  }, [myEmployee, isSuperAdmin, isAdmin, isLineManager, loadTimeRequests, decideGlobalTimeRequest]);

  /**
   * Remove the row optimistically; let the view refresh it if deletion fails.
   */
  const handleDeleteTimeRequest = useCallback(async (requestId: string) => {
    setTimeRequests((prev) => (prev ? prev.filter((request) => request.id !== requestId) : []));
    const actorName = myEmployee ? (myEmployee.display_name || `${myEmployee.first_name} ${myEmployee.last_name}`) : "Administrator";
    const actorRole = isSuperAdmin ? "super_admin" : "admin";
    await deleteTimeRequest({ requestId, actorName, actorRole });
  }, [myEmployee, isSuperAdmin]);

  return {
    timeRequests,
    filteredTimeRequests,
    setFilteredTimeRequests,
    timeRequestsLoading,
    pendingTimeRequestsCount,
    loadTimeRequests,
    handleSyncFromDevice,
    handleApproveTimeRequest,
    handleRejectTimeRequest,
    handleDeleteTimeRequest,
  };
}
