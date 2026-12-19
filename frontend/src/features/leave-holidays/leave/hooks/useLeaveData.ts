import { useState, useEffect, useCallback, useRef } from "react";
import { api } from "@/shared/lib/apiClient";
import { useAuth } from "@/features/auth";
import { usePermissions } from "@/features/auth";
import { useBranchScope } from "@/context/BranchContext";
import type { LeaveRequest, Employee, LeaveTypePolicy } from "../types";
import { getLeaveEmployeeName, isConfirmedLeaveStatus } from "../utils/leaveDisplayUtils";
import { normalizeLeaveRequest } from "../utils/leaveRequestUtils";
import { filterSubordinateEmployees } from "@/lib/subordinateUtils";
import { isPhoneSyntheticEmail } from "@/lib/phoneUtils";
import { isEmployeeHrReviewer, getStoredHrReviewerIds, fetchHrReviewerIds } from "../services/leaveHrReviewerService";
import { getCurrentUserEmployee, getSynchronousCurrentUserEmployee } from "@/services/currentUserEmployee";
import {
  fetchLeaveSettings,
  resolveLeaveTypePolicyConfig,
} from "../services/leaveSettingsService";

export { normalizeLeaveRequest };

function findEmployee(team: Employee[], email: string) {
  return team.find(employee => isPhoneSyntheticEmail(email)
    ? !employee.email || isPhoneSyntheticEmail(employee.email)
    : employee.email?.toLowerCase() === email.toLowerCase()) ?? null;
}

async function fetchManagedData(email: string, currentMe: Employee | null, branchQuery: string, leavesQuery: string, canAll: boolean) {
  const [teamRes, fetchedLeaves, currentEmployee, directory] = await Promise.all([
    api.get<{ employees: Employee[]; manager: Employee | null }>(`/leaves/team${branchQuery}`),
    api.get<LeaveRequest[]>(`/leaves${leavesQuery}`),
    getCurrentUserEmployee(email),
    // Global leave access reads the same employee directory as the Employees and
    // Change Status pages, so the picker lists every employee, not just the branch
    // chosen in the topbar. Falls back to the leave-scoped team when the caller has
    // no 'employees' module access.
    canAll ? api.get<Employee[]>("/employees/directory").catch(() => null) : Promise.resolve(null),
  ]);
  const allTeam = directory && directory.length > 0 ? directory : teamRes.employees;

  const me = (currentEmployee as unknown as Employee | null) || currentMe || findEmployee(allTeam, email);
  const manager = me?.reports_to ? allTeam.find(e => e.id === me.reports_to) || teamRes.manager : null;
  const hrStaff = allTeam.filter(e => [e.department, e.role].some(field => field?.toLowerCase().includes("hr")));
  return { allTeam, me, manager, hrStaff, fetchedLeaves };
}

function restrictToTeam(rows: LeaveRequest[], team: Employee[]) {
  const ids = new Set(team.map(e => e.id));
  return rows.filter(row => ids.has(row.employee_id));
}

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
  const loadedTeamRef = useRef<{ branch: string | null | undefined; canAll: boolean; team: Employee[]; me: Employee | null } | null>(null);

  // Reactively track HR Reviewer updates
  useEffect(() => {
    const handleHrUpdate = () => {
      setHrReviewerIds(getStoredHrReviewerIds());
    };
    window.addEventListener("leave_hr_reviewer_updated", handleHrUpdate);
    return () => window.removeEventListener("leave_hr_reviewer_updated", handleHrUpdate);
  }, []);

  const isHrReviewer = isEmployeeHrReviewer(myEmployee?.id, myEmployee?.employee_code, hrReviewerIds);
  const hasSubordinates = employees.some(
    (e) =>
      (e.reports_to === myEmployee?.id ||
        (e as any).line_manager === myEmployee?.id ||
        (e as any).head_of_department_id === myEmployee?.id) &&
      e.id !== myEmployee?.id
  );
  const isLineManager = Boolean(isLineManagerRole || hasSubordinates || (myEmployee?.role?.toLowerCase().includes("manager")));
  const canViewAll = (isAdmin || isSuperAdmin || isHrReviewer || (!isBranchAdmin && !!role?.leave_view_all_employees)) && !isPartnerBranchBlocked;
  const canViewOwnBranch = !canViewAll && (isBranchAdmin || !!role?.leave_view_own_branch) && !isPartnerBranchBlocked;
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
  // A refresh requested while another is running (e.g. right after creating a
  // leave) is queued instead of dropped, so the new row always appears.
  const queuedReloadRef = useRef<{ silent: boolean } | null>(null);

  const loadData = useCallback(async (isSilent = false) => {
    if (inFlightRef.current) {
      const prev = queuedReloadRef.current;
      queuedReloadRef.current = { silent: isSilent && (prev?.silent ?? true) };
      return;
    }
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

    async function loadRecords(email: string) {
      // 1. Synchronize HR Reviewer Setting from DB (using deduped cache)
      const [activeHrIds, recordViewer] = await Promise.all([
        fetchHrReviewerIds(),
        flagsRef.current.canViewAll ? false : api.get<boolean>("/reference/leave-record-viewers/me", {
          signal: AbortSignal.timeout(10000), cache: "no-store",
        }).catch(() => false),
      ]);
      setHrReviewerIds(activeHrIds);

      // 2. Check permissions first to avoid redundant current-user employee query
      const { canViewAll: canAll, canViewOwnBranch: canBranch, isSuperAdmin: isSuper, targetBranch: curBranch } = flagsRef.current;
      let shouldLoadFull = Boolean(canAll || canBranch || isSuper || isLineManager);

      let currentMe = flagsRef.current.myEmployee || (getSynchronousCurrentUserEmployee(email) as unknown as Employee | null);
      if (!shouldLoadFull && !currentMe) {
        currentMe = (await getCurrentUserEmployee(email)) as unknown as Employee;
        if (currentMe) setMyEmployee(currentMe);
      }

      const isUserHrReviewer = isEmployeeHrReviewer(currentMe?.id, currentMe?.employee_code, activeHrIds);
      if (isUserHrReviewer) shouldLoadFull = true;

      if (shouldLoadFull) {
        await loadManaged();
      } else {
        await loadIndividual(email, activeHrIds, recordViewer);
      }

      async function loadManaged() {
        const branchQuery = curBranch ? `?branchId=${encodeURIComponent(curBranch)}` : "";
        // Global leave administrators see every request, including ones they
        // created on behalf of employees outside the topbar-selected branch.
        const leavesQuery = canAll || recordViewer ? "" : branchQuery;
        const cachedTeam =
          isSilent &&
          loadedTeamRef.current &&
          loadedTeamRef.current.branch === curBranch &&
          loadedTeamRef.current.canAll === canAll
            ? loadedTeamRef.current
            : null;

        let allTeam: Employee[];
        let lrRes: LeaveRequest[];
        let me: Employee | null;

        if (cachedTeam) {
          lrRes = await api.get<LeaveRequest[]>(`/leaves${leavesQuery}`);
          allTeam = cachedTeam.team;
          me = cachedTeam.me;
        } else {
          const data = await fetchManagedData(email, currentMe, branchQuery, leavesQuery, canAll);
          allTeam = data.allTeam;
          me = data.me;
          lrRes = data.fetchedLeaves;
          setMyApproverName(data.manager ? getLeaveEmployeeName(data.manager) : "");
          setHrApprovers(data.hrStaff);
          setMyEmployee(me);
          if (allTeam.length > 0) {
            loadedTeamRef.current = { branch: curBranch, canAll, team: allTeam, me };
          }
        }

        showManagedRecords(allTeam, me, lrRes);
      }

      function showManagedRecords(allTeam: Employee[], me: Employee | null, lrRes: LeaveRequest[]) {
        let scopedTeam = allTeam;
        const isSupervisorOnly = Boolean((isLineManagerRole || isLineManager) && !isSuper && !isAdmin && !isUserHrReviewer);
        if (isSupervisorOnly && me) {
          scopedTeam = filterSubordinateEmployees(allTeam, me, true);
        }
        setEmployees(scopedTeam);

        showRecords(canAll || recordViewer ? lrRes : restrictToTeam(lrRes, scopedTeam), allTeam);
      }

    }

    async function loadIndividual(email: string, activeHrIds: string[], recordViewer: boolean) {
      // 3. Fallback for individual employee scope
      const me = await getCurrentUserEmployee(email) as unknown as Employee | null;
      setMyEmployee(me);

      if (!me) {
        setEmployees([]);
        setRequests([]);
        setCalendarRequests([]);
        return;
      }

      const isMeHr = isEmployeeHrReviewer(me.id, me.employee_code, activeHrIds);
      if (isMeHr) {
        showRecords(await api.get<LeaveRequest[]>("/leaves"), []);
        return;
      }

      const team = await api.get<{ employees: Employee[]; manager: Employee | null }>("/leaves/team");

      setMyApproverName(team.manager ? getLeaveEmployeeName(team.manager) : "");

      const combinedTeam = [me, ...team.employees.filter((e) => e.id !== me.id)];
      setEmployees(combinedTeam);

      const targetIds = combinedTeam.map((e) => e.id);
      const lr = await api.get<LeaveRequest[]>(recordViewer ? "/leaves" :
        `/leaves?employeeId=${encodeURIComponent(targetIds.join(","))}&includeReviewing=true`);

      showRecords(lr, combinedTeam);
    }

    function showRecords(rows: LeaveRequest[], team: Employee[]) {
      const byId = new Map(team.map(employee => [employee.id, employee]));
      const requests = rows.map(row => {
        const raw = Array.isArray(row.employees) ? row.employees[0] : row.employees;
        const full = byId.get(row.employee_id);
        return normalizeLeaveRequest({ ...row, employees: full ? { ...raw, ...full } : raw ?? null });
      });
      setRequests(requests);
      setCalendarRequests(requests.filter(row => isConfirmedLeaveStatus(row.status)));
    }

    try {
      await loadRecords(user.email);
    } catch (err) {
      console.error("Error loading leave data:", err);
    } finally {
      inFlightRef.current = false;
      if (!isSilent) {
        setLoading(false);
      }
      const queued = queuedReloadRef.current;
      queuedReloadRef.current = null;
      if (queued) loadData(queued.silent).catch(() => setLoading(false));
    }
  }, [user?.email, isAdmin, isLineManager, isLineManagerRole]);

  // Load leave types once using deduped cache
  useEffect(() => {
    fetchLeaveSettings().then((data) => {
      if (data && data.length > 0) {
        const policies: LeaveTypePolicy[] = data.map((t) => ({
          type: t.code?.toLowerCase() || t.name?.toLowerCase(),
          name: t.name,
          default_days: t.is_unpaid ? null : (t.default_days ?? null),
          is_unpaid: Boolean(t.is_unpaid),
          rate: t.rate,
          excluded_contract_types: t.excluded_contract_types || [],
          policy_config: resolveLeaveTypePolicyConfig(t),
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
