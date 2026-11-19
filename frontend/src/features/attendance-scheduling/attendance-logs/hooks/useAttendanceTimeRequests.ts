import { useCallback, useEffect, useMemo, useState } from "react";
import { uiText as appUiText } from "@/i18n/ui-text";
import { toast } from "@/components/Toast";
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

export function getTimeRequestApprovalRole({ isSuperAdmin, isAdmin, isLineManager }: TimeRequestPermissions): string {
  if (isSuperAdmin) return "super_admin";
  if (isAdmin) return "admin";
  if (isLineManager) return "line_manager";
  return "supervisor";
}

export function getTimeRequestCreationRole(isSuperAdmin: boolean, isAdmin: boolean): string {
  if (isSuperAdmin) return "super_admin";
  if (isAdmin) return "admin";
  return "hr_admin";
}

export function useAttendanceTimeRequests({
  canViewAll, userBranchId, myEmployee, fetchData, isSuperAdmin, isAdmin, isLineManager,
}: TimeRequestOptions) {
  const [timeRequests, setTimeRequests] = useState<TimeRequest[]>([]);
  const [filteredTimeRequests, setFilteredTimeRequests] = useState<TimeRequest[] | null>(null);
  const [timeRequestsLoading, setTimeRequestsLoading] = useState(false);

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

  useEffect(() => {
    loadTimeRequests();
  }, [loadTimeRequests]);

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

  const pendingTimeRequestsCount = useMemo(() => timeRequests.filter((request) => request.status === "pending").length, [timeRequests]);

  const handleApproveTimeRequest = useCallback(async (request: TimeRequest) => {
    const approverName = myEmployee ? (myEmployee.display_name || `${myEmployee.first_name} ${myEmployee.last_name}`) : "Administrator";
    const approverId = myEmployee?.id || "system-admin";
    const actorRole = getTimeRequestApprovalRole({ isSuperAdmin, isAdmin, isLineManager });
    await approveTimeRequest({ request, approverEmployeeId: approverId, approverName, actorRole });
    await loadTimeRequests();
    await fetchData();
  }, [myEmployee, isSuperAdmin, isAdmin, isLineManager, loadTimeRequests, fetchData]);

  const handleRejectTimeRequest = useCallback(async (requestId: string, reason: string) => {
    const approverName = myEmployee ? (myEmployee.display_name || `${myEmployee.first_name} ${myEmployee.last_name}`) : "Administrator";
    const approverId = myEmployee?.id || "system-admin";
    const actorRole = getTimeRequestApprovalRole({ isSuperAdmin, isAdmin, isLineManager });
    await rejectTimeRequest({ requestId, approverEmployeeId: approverId, rejectionReason: reason, approverName, actorRole });
    await loadTimeRequests();
  }, [myEmployee, isSuperAdmin, isAdmin, isLineManager, loadTimeRequests]);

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
