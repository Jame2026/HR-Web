import { useState, useEffect, useCallback, useRef } from "react";
import { api } from "@/shared/lib/apiClient";
import { useAuth } from "@/context/AuthContext";
import { usePermissions } from "@/hooks/usePermissions";
import { useBranchScope } from "@/context/BranchContext";
import type { LeaveRequest, Employee, LeaveTypePolicy } from "../types";
import { getLeaveEmployeeName } from "../utils/leaveDisplayUtils";
import { normalizeLeaveRequest } from "../utils/leaveRequestUtils";
import { filterSubordinateEmployees } from "@/lib/subordinateUtils";
import { isPhoneSyntheticEmail } from "@/lib/phoneUtils";
import { isEmployeeHrReviewer, getStoredHrReviewerIds, fetchHrReviewerIds } from "../services/leaveHrReviewerService";
import { getCurrentUserEmployee, getSynchronousCurrentUserEmployee } from "@/services/currentUserEmployee";
import { fetchLeaveSettings } from "../services/leaveSettingsService";

export { normalizeLeaveRequest };

export function useLeaveData() {
  const { user } = useAuth();
  const { role, isAdmin, isSuperAdmin: isSuperRole, isLineManager: isLineManagerRole, loading: permsLoading } = usePermissions();
  const { isSuperAdmin: isBranchSuperAdmin, isBranchAdmin, userBranchId, userBranchName, targetBranch, isPartnerBranchBlocked } = useBranchScope();

  const isSuperAdmin = Boolean(
    isSuperRole ||
    isBranchSuperAdmin ||
    role?.is_admin ||
    role?.name === "Super Admin" ||
    role?.allowed_modules?.includes("*")
  );

  const [hrReviewerIds, setHrReviewerIds] = useState<string[]>(() => getStoredHrReviewerIds());
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [calendarRequests, setCalendarRequests] = useState<LeaveRequest[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [myEmployee, setMyEmployee] = useState<Employee | null>(() => {
    return (getSynchronousCurrentUserEmployee(user?.email) as unknown as Employee) || null;
  });
  const [myApproverName, setMyApproverName] = useState("");
  const [hrApprovers, setHrApprovers] = useState<Employee[]>([]);
  const [leaveTypePolicies, setLeaveTypePolicies] = useState<LeaveTypePolicy[]>([]);
  const [loading, setLoading] = useState(true);

  const inFlightRef = useRef(false);

  // Reactively track HR Reviewer updates
  useEffect(() => {
    const handleHrUpdate = () => {
      setHrReviewerIds(getStoredHrReviewerIds());
    };
    window.addEventListener("leave_hr_reviewer_updated", handleHrUpdate);
    return () => window.removeEventListener("leave_hr_reviewer_updated", handleHrUpdate);
  }, []);

  const isHrReviewer = isEmployeeHrReviewer(myEmployee?.id, myEmployee?.employee_code, hrReviewerIds);
<<<<<<< HEAD
=======
  const canViewAll = (isAdmin || isSuperAdmin || isHrReviewer || (!isBranchAdmin && !!role?.leave_view_all_employees)) && !isPartnerBranchBlocked;
  const canViewOwnBranch = !canViewAll && (isBranchAdmin || !!role?.leave_view_own_branch) && !isPartnerBranchBlocked;
>>>>>>> c1e7d4fb (fix code)
  const hasSubordinates = employees.some(
    (e) =>
      (e.reports_to === myEmployee?.id ||
        (e as any).line_manager === myEmployee?.id ||
        (e as any).head_of_department_id === myEmployee?.id) &&
      e.id !== myEmployee?.id
  );
  const isLineManager = Boolean(isLineManagerRole || hasSubordinates || (myEmployee?.role?.toLowerCase().includes("manager")));
<<<<<<< HEAD
  const canViewAll = (isAdmin || isSuperAdmin || isHrReviewer || (!isBranchAdmin && !!role?.leave_view_all_employees)) && !isPartnerBranchBlocked;
  const canViewOwnBranch = !canViewAll && (isBranchAdmin || !!role?.leave_view_own_branch) && !isPartnerBranchBlocked;
=======
>>>>>>> c1e7d4fb (fix code)
  const canManage = canViewAll || canViewOwnBranch || isLineManager;
  const canApproveLeave = (isAdmin || isSuperAdmin || isBranchAdmin || isHrReviewer || !!role?.leave_approve || isLineManager) && !isPartnerBranchBlocked;

  // Keep latest flags in refs to prevent unnecessary recreation of loadData
  const flagsRef = useRef({
    canViewAll,
    canViewOwnBranch,
    isSuperAdmin,
    targetBranch,
    isPartnerBranchBlocked,
    myEmployee,
  });
  flagsRef.current = {
    canViewAll,
    canViewOwnBranch,
    isSuperAdmin,
    targetBranch,
    isPartnerBranchBlocked,
    myEmployee,
  };

  const lastActionTimeRef = useRef(0);

  const loadData = useCallback(async (isSilent = false) => {
    if (inFlightRef.current) return;
    if (!user?.email || flagsRef.current.isPartnerBranchBlocked) {
      setEmployees([]);
      setRequests([]);
      setCalendarRequests([]);
      setLoading(false);
      return;
    }

    inFlightRef.current = true;
    lastActionTimeRef.current = Date.now();
    if (!isSilent) {
      setLoading(true);
    }

    try {
      // 1. Synchronize HR Reviewer Setting from DB (using deduped cache)
      const activeHrIds = await fetchHrReviewerIds();
      setHrReviewerIds(activeHrIds);

      // 2. Check permissions first to avoid redundant current-user employee query
      const { canViewAll: canAll, canViewOwnBranch: canBranch, isSuperAdmin: isSuper, targetBranch: curBranch } = flagsRef.current;
      let shouldLoadFull = Boolean(canAll || canBranch || isSuper || isLineManager);

      let currentMe = flagsRef.current.myEmployee || (getSynchronousCurrentUserEmployee(user?.email) as unknown as Employee | null);
      if (!shouldLoadFull && !currentMe && user?.email) {
        currentMe = (await getCurrentUserEmployee(user.email)) as unknown as Employee;
        if (currentMe) setMyEmployee(currentMe);
      }

      const isUserHrReviewer = isEmployeeHrReviewer(currentMe?.id, currentMe?.employee_code, activeHrIds);
      if (isUserHrReviewer) shouldLoadFull = true;

      // 3. Optimized Branch / Full Team View
      if (shouldLoadFull) {
        const [teamRes, lrRes, currentEmployee] = await Promise.all([
          api.get<{ employees: Employee[]; manager: Employee | null }>(`/leaves/team?branchId=${encodeURIComponent(curBranch || "")}`),
          api.get<any[]>(`/leaves?branchId=${encodeURIComponent(curBranch || "")}`),
          getCurrentUserEmployee(user.email),
        ]);
        const allTeam = teamRes.employees;

        // In-memory resolution of 'me'
        const me =
          (currentEmployee as unknown as Employee | null) ||
          currentMe ||
          allTeam.find((r: any) =>
            isPhoneSyntheticEmail(user.email!)
              ? !r.email || isPhoneSyntheticEmail(r.email)
              : r.email?.toLowerCase() === user.email!.toLowerCase()
          ) ||
          null;
        setMyEmployee(me);

        // In-memory resolution of manager
        if (me?.reports_to) {
          const mgr = allTeam.find((e) => e.id === me.reports_to) || teamRes.manager;
          setMyApproverName(mgr ? getLeaveEmployeeName(mgr) : "");
        } else {
          setMyApproverName("");
        }

        // In-memory resolution of HR Staff
        const hrStaff = allTeam.filter((e) => {
          const dept = (e.department || "").toLowerCase();
          const empRole = (e.role || "").toLowerCase();
          return dept.includes("hr") || empRole.includes("hr");
        });
        setHrApprovers(hrStaff);

        let scopedTeam = allTeam;
        const isSupervisorOnly = Boolean((isLineManagerRole || isLineManager) && !isSuper && !isAdmin && !isUserHrReviewer);
        if (isSupervisorOnly && me) {
          scopedTeam = filterSubordinateEmployees(allTeam, me, true);
        }
        setEmployees(scopedTeam);

        // Normalize requests
        let lrData = (Array.isArray(lrRes) ? lrRes : (lrRes as any)?.data) || [];
        const idsSet = new Set(scopedTeam.map((e) => e.id));
        lrData = lrData.filter((r) => idsSet.has(r.employee_id));

        const empMap = new Map(allTeam.map((e) => [e.id, e]));
        const allReqs = lrData.map((x: any) => {
          const rawEmp = Array.isArray(x.employees) ? x.employees[0] : x.employees || null;
          const fullEmp = (x.employee_id && empMap.get(x.employee_id)) || rawEmp;
          return normalizeLeaveRequest({
            ...x,
            employees: fullEmp ? { ...rawEmp, ...fullEmp } : rawEmp,
          });
        });
        setRequests(allReqs);
        setCalendarRequests(allReqs.filter((r) => r.status === "approved"));
        return;
      }

      // 3. Fallback for individual employee scope
      const me: any = await getCurrentUserEmployee(user.email);
      setMyEmployee(me);

      if (!me) {
        setEmployees([]);
        setRequests([]);
        setCalendarRequests([]);
        return;
      }

      const isMeHr = isEmployeeHrReviewer(me.id, me.employee_code, activeHrIds);
      if (isMeHr) {
        const allLr = await api.get<any[]>("/leaves");

        const allReqs = (allLr || []).map((x: any) =>
          normalizeLeaveRequest({
            ...x,
            employees: Array.isArray(x.employees) ? x.employees[0] : x.employees || null,
          })
        );
        setRequests(allReqs);
        setCalendarRequests(allReqs.filter((r) => r.status === "approved"));
        return;
      }

      const team = await api.get<{ employees: Employee[]; manager: Employee | null }>("/leaves/team");

      setMyApproverName(team.manager ? getLeaveEmployeeName(team.manager) : "");

      const combinedTeam = [me, ...team.employees.filter((e) => e.id !== me.id)];
      setEmployees(combinedTeam);

      const targetIds = combinedTeam.map((e) => e.id);
      const lr = await api.get<any[]>(`/leaves?employeeId=${encodeURIComponent(targetIds.join(","))}`);

      const empMap = new Map(combinedTeam.map((e) => [e.id, e]));
      const allReqs = (lr || []).map((x: any) => {
        const rawEmp = Array.isArray(x.employees) ? x.employees[0] : x.employees || null;
        const fullEmp = (x.employee_id && empMap.get(x.employee_id)) || rawEmp;
        return normalizeLeaveRequest({
          ...x,
          employees: fullEmp ? { ...rawEmp, ...fullEmp } : rawEmp,
        });
      });
      setRequests(allReqs);
      setCalendarRequests(allReqs.filter((r) => r.status === "approved"));
    } catch (err) {
      console.error("Error loading leave data:", err);
    } finally {
      inFlightRef.current = false;
      if (!isSilent) {
        setLoading(false);
      }
    }
  }, [user?.email, isAdmin, isLineManager, isLineManagerRole]);

  // Load leave types once using deduped cache
  useEffect(() => {
    fetchLeaveSettings().then((data) => {
      if (data && data.length > 0) {
        const policies: LeaveTypePolicy[] = data.map((t) => ({
          type: t.code?.toLowerCase() || t.name?.toLowerCase(),
          default_days: t.is_unpaid ? null : (t.default_days ?? null),
          is_unpaid: Boolean(t.is_unpaid),
        }));
        setLeaveTypePolicies(policies);
      }
    });
  }, []);

  // Refresh periodically while the screen is visible.
  useEffect(() => {
    if (permsLoading || !user?.email) return;
    loadData();

    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible" && Date.now() - lastActionTimeRef.current >= 2500) loadData(true);
    }, 30000);
    return () => window.clearInterval(timer);
  // NOTE: targetBranch is intentionally omitted — it is already read via
  // flagsRef.current inside loadData, so listing it here would cause a
  // second fetch every time BranchContext resolves (double-fire on mount).
  }, [permsLoading, user?.email, loadData]);

  return {
    user, role, isAdmin, isSuperAdmin, isBranchAdmin, isPartnerBranchBlocked, userBranchId, userBranchName, targetBranch,
    canViewAll, canViewOwnBranch, canManage, canApproveLeave, isHrReviewer, requests, setRequests, calendarRequests, employees,
    myEmployee, myApproverName, hrApprovers, leaveTypePolicies, loading, loadData,
  };
}
