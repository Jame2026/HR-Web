import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { usePermissions } from "@/hooks/usePermissions";
import { useBranchScope } from "@/context/BranchContext";
import type { LeaveRequest, Employee, LeaveTypePolicy } from "../types";
import { applyUserEmployeeFilter, isPhoneSyntheticEmail } from "@/lib/phoneUtils";
import { getLeaveEmployeeName } from "../utils/leaveDisplayUtils";
import { normalizeLeaveRequest } from "../utils/leaveRequestUtils";
import { filterSubordinateEmployees } from "@/lib/subordinateUtils";
import { isEmployeeHrReviewer, getStoredHrReviewerIds, fetchHrReviewerIds } from "../services/leaveHrReviewerService";
import { getCurrentUserEmployee, getSynchronousCurrentUserEmployee } from "@/services/currentUserEmployee";
import { fetchLeaveSettings } from "../services/leaveSettingsService";

export { normalizeLeaveRequest };

const EMPLOYEE_FIELDS =
  "id, first_name, last_name, display_name, full_name, gender, role, position, department, division, site, bu_full_name, code_bu, join_date, start_date, employment_type, contract_type, nationality, annual_leave_days, avatar_url, branch_id, email, reports_to, line_manager, head_of_department, head_of_department_id, leave_approval_condition, employee_code, biometric_user_id, branches(id, name)";

const LEAVE_REQUEST_EMPLOYEE_FIELDS =
  "id, first_name, last_name, display_name, full_name, role, department, avatar_url, email, branch_id, reports_to, line_manager, head_of_department, head_of_department_id, leave_approval_condition, employee_code, biometric_user_id, branches(id, name)";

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
  const canViewAll = (isAdmin || isSuperAdmin || isHrReviewer || (!isBranchAdmin && !!role?.leave_view_all_employees)) && !isPartnerBranchBlocked;
  const canViewOwnBranch = !canViewAll && (isBranchAdmin || !!role?.leave_view_own_branch) && !isPartnerBranchBlocked;
  const canManage = canViewAll || canViewOwnBranch || isLineManager;
  const hasSubordinates = employees.some(
    (e) =>
      (e.reports_to === myEmployee?.id ||
        (e as any).line_manager === myEmployee?.id ||
        (e as any).head_of_department_id === myEmployee?.id) &&
      e.id !== myEmployee?.id
  );
  const isLineManager = Boolean(isLineManagerRole || hasSubordinates || (myEmployee?.role?.toLowerCase().includes("manager")));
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
        let teamQuery = supabase
          .from("employees")
          .select(EMPLOYEE_FIELDS)
          .is("deleted_at", null)
          .order("first_name");

        if (curBranch && !isSuper && !isUserHrReviewer) {
          teamQuery = teamQuery.or(`branch_id.eq.${curBranch},branch_id.is.null`);
        }

        let reqQuery = supabase
          .from("leave_requests")
          .select(`id, employee_id, leave_type, start_date, end_date, days, status, reason, created_at, employees(${LEAVE_REQUEST_EMPLOYEE_FIELDS})`)
          .is("deleted_at", null)
          .order("created_at", { ascending: false });

        // Execute employees and leave requests in parallel batch
        const [teamRes, lrRes] = await Promise.all([teamQuery, reqQuery]);
        const allTeam = teamRes.data || [];

        // In-memory resolution of 'me'
        const me = currentMe || allTeam.find((r: any) =>
          isPhoneSyntheticEmail(user.email!)
            ? !r.email || isPhoneSyntheticEmail(r.email)
            : r.email?.toLowerCase() === user.email!.toLowerCase()
        ) || null;
        setMyEmployee(me);

        // In-memory resolution of manager
        if (me?.reports_to) {
          const mgr = allTeam.find((e) => e.id === me.reports_to);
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
        let lrData = lrRes.data || [];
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
      let me: any = await getCurrentUserEmployee(user.email);
      if (!me) {
        const meQuery = applyUserEmployeeFilter(supabase.from("employees").select(EMPLOYEE_FIELDS), user.email);
        const { data: rows } = await meQuery.limit(5);
        me = rows && rows.length > 0
          ? ((isPhoneSyntheticEmail(user.email) ? rows.find((r: any) => !r.email || isPhoneSyntheticEmail(r.email)) : rows.find((r: any) => r.email?.toLowerCase() === user.email.toLowerCase())) || rows[0])
          : null;
      }
      setMyEmployee(me);

      if (!me) {
        setEmployees([]);
        setRequests([]);
        setCalendarRequests([]);
        return;
      }

      const isMeHr = isEmployeeHrReviewer(me.id, me.employee_code, activeHrIds);
      if (isMeHr) {
        const { data: allLr } = await supabase
          .from("leave_requests")
          .select(`id, employee_id, leave_type, start_date, end_date, days, status, reason, created_at, employees(${LEAVE_REQUEST_EMPLOYEE_FIELDS})`)
          .is("deleted_at", null)
          .order("created_at", { ascending: false });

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

      const myEmpIds = [me.id];
      const [mgrRes, directReportsRes] = await Promise.all([
        me.reports_to
          ? supabase.from("employees").select("id, first_name, last_name, display_name, full_name, role, position, avatar_url").eq("id", me.reports_to).maybeSingle()
          : Promise.resolve({ data: null }),
        supabase.from("employees").select(EMPLOYEE_FIELDS).or(`reports_to.in.(${myEmpIds.join(",")}),line_manager.in.(${myEmpIds.join(",")}),head_of_department_id.in.(${myEmpIds.join(",")})`).is("deleted_at", null),
      ]);

      setMyApproverName(mgrRes.data ? getLeaveEmployeeName(mgrRes.data) : "");

      const combinedTeam = [me, ...(directReportsRes.data || []).filter((e) => e.id !== me.id)];
      setEmployees(combinedTeam);

      const targetIds = combinedTeam.map((e) => e.id);
      const { data: lr } = await supabase
        .from("leave_requests")
        .select(`id, employee_id, leave_type, start_date, end_date, days, status, reason, created_at, employees(${LEAVE_REQUEST_EMPLOYEE_FIELDS})`)
        .in("employee_id", targetIds)
        .is("deleted_at", null)
        .order("created_at", { ascending: false });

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
  }, [user?.email]);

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

  // Subscribe to realtime changes once, debounced
  useEffect(() => {
    if (permsLoading || !user?.email) return;
    loadData();

    let debounceTimer: any = null;
    const debouncedReload = () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        // If a local user action (approve, reject, cancel) just fetched within 2.5s, skip duplicate reload
        if (Date.now() - lastActionTimeRef.current < 2500) return;
        loadData(true);
      }, 1000);
    };

    const ch = supabase
      .channel("leave-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "leave_requests" }, debouncedReload)
      .subscribe();

    return () => {
      clearTimeout(debounceTimer);
      supabase.removeChannel(ch);
    };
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
