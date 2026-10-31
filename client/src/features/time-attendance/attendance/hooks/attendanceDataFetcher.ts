import { supabase } from "@/lib/supabase";
import type { Employee, AttendanceRecord, WorkLocation } from "../types";
import { compareBiometricIds } from "@/lib/biometricUtils";

export interface FetchAttendanceParams {
  targetBranch: string | null;
  isLeader: boolean;
  canViewAllBranches: boolean;
  isLineManager: boolean;
  isPartnerBranchBlocked: boolean;
  userEmail?: string;
  cachedWorkLocs?: WorkLocation[] | null;
  empRecord?: Employee | null;
}

export interface FetchAttendanceResult {
  records: AttendanceRecord[];
  employees: Employee[];
}

export async function fetchAttendanceFromDb(params: FetchAttendanceParams): Promise<FetchAttendanceResult> {
  const {
    targetBranch,
    isLeader,
    canViewAllBranches,
    isLineManager,
    isPartnerBranchBlocked,
    userEmail,
    cachedWorkLocs,
    empRecord,
  } = params;

  // All Branches has no branch ID; users with access to all branches can still load employees.
  if (!canViewAllBranches && (isPartnerBranchBlocked || !targetBranch)) {
    return { records: [], employees: [] };
  }

  if (isLeader) {
    let empQuery = supabase
      .from("employees")
      .select("id, first_name, last_name, display_name, full_name, department, division, line_manager, reports_to, role, position, avatar_url, branch_id, status, branches(id, name), default_work_location_id, work_locations:default_work_location_id(id, name), employee_code, biometric_user_id, basic_salary, contract_rate, contract_rate_currency, contract_rate_frequency, tax_method, contract_type, employment_type, site, join_date, bu_full_name, head_of_department")
      .is("deleted_at", null)
      .order("first_name");

    if (!canViewAllBranches) {
      empQuery = empQuery.eq("branch_id", targetBranch);
    }

    const [{ data: team, error: empErr }, { data: exitRows }] = await Promise.all([
      empQuery,
      supabase.from("employee_exits").select("id, employee_id, status"),
    ]);

    if (empErr) throw empErr;

    const exitedEmpIds = new Set(
      (exitRows || [])
        .filter((ex: any) => (ex.status || "").toLowerCase().trim() !== "cancelled")
        .map((ex: any) => ex.employee_id)
        .filter(Boolean)
    );

    const isExitStaff = (emp: any) => {
      const st = (emp.status || "").toLowerCase().trim();
      if (
        st === "inactive" || st === "exited" || st === "terminated" ||
        st === "resigned" || st === "suspended" || st === "deactivate" ||
        st === "deactivated" || st.includes("exit") || st.includes("black") ||
        st.includes("terminat") || st.includes("resign") || st.includes("suspend") || st.includes("inact")
      ) {
        return true;
      }
      return exitedEmpIds.has(emp.id);
    };

    let empList = ((team as unknown as Employee[]) || []).filter((e) => !isExitStaff(e));
    if (isLineManager && empRecord) {
      const myId = empRecord.id;
      const myName = `${empRecord.last_name || ""} ${empRecord.first_name || ""}`.trim().toLowerCase();
      const myDisplayName = (empRecord.display_name || empRecord.full_name || myName).trim().toLowerCase();
      const myEmail = (userEmail || "").toLowerCase().trim();
      const myDept = (empRecord.department || "").trim().toLowerCase();
      const myDiv = ((empRecord as any).division || "").trim().toLowerCase();

      empList = empList.filter((e: any) => {
        if (e.id === myId || e.reports_to === myId) return true;
        const eLm = (e.line_manager || "").trim().toLowerCase();
        if (eLm && (eLm === myName || eLm === myDisplayName || eLm === myEmail)) return true;
        if (myDept && e.department && e.department.trim().toLowerCase() === myDept) return true;
        if (myDiv && e.division && e.division.trim().toLowerCase() === myDiv) return true;
        return false;
      });
    }

    empList.sort((a, b) => compareBiometricIds(a.biometric_user_id, b.biometric_user_id));

    const ids = empList.map((e) => e.id);
    const empMap = new Map(empList.map((e) => [e.id, e]));

    let rawRecords: AttendanceRecord[] = [];
    if (ids.length > 0) {
      const { data: recData, error: recErr } = await supabase
        .from("attendance_records")
        .select("*, employees(id, first_name, last_name, display_name, full_name, department, division, role, avatar_url, branch_id, branches(id, name), default_work_location_id, biometric_user_id, employee_code, basic_salary, contract_rate, contract_rate_currency, contract_rate_frequency, tax_method, contract_type, employment_type, site), work_location:work_locations(id, name)")
        .is("deleted_at", null)
        .in("employee_id", ids)
        .order("date", { ascending: false })
        .limit(canViewAllBranches ? 5000 : 2000);
      if (recErr) console.warn("Error fetching attendance records:", recErr);
      rawRecords = (recData as unknown as AttendanceRecord[]) || [];
    }

    const mapped = rawRecords.map((r) => {
      const emp = empMap.get(r.employee_id) || r.employees;
      let rec = { ...r, employees: emp };
      if (!rec.work_location_id && emp?.default_work_location_id) {
        const locId = emp.default_work_location_id;
        const locObj = cachedWorkLocs?.find((wl) => wl.id === locId);
        rec = { ...rec, work_location_id: locId, work_location: locObj ? { id: locObj.id, name: locObj.name } : null };
      }
      return rec;
    });

    mapped.sort((a, b) => {
      const dateComp = (b.date || "").localeCompare(a.date || "");
      if (dateComp !== 0) return dateComp;
      const bioComp = compareBiometricIds(a.employees?.biometric_user_id, b.employees?.biometric_user_id);
      if (bioComp !== 0) return bioComp;
      const nameA = a.employees?.display_name || a.employees?.full_name || a.employees?.first_name || "";
      const nameB = b.employees?.display_name || b.employees?.full_name || b.employees?.first_name || "";
      return nameA.localeCompare(nameB);
    });

    return { records: mapped, employees: empList };
  }

  // Regular Employee view
  if (empRecord) {
    const { data: recData } = await supabase
      .from("attendance_records")
      .select("*, employees(id, first_name, last_name, display_name, full_name, department, division, role, avatar_url, branch_id, branches(id, name), default_work_location_id, biometric_user_id, employee_code, basic_salary, contract_rate, contract_rate_currency, contract_rate_frequency, tax_method, contract_type, employment_type, site), work_location:work_locations(id, name)")
      .eq("employee_id", empRecord.id)
      .is("deleted_at", null)
      .order("date", { ascending: false })
      .limit(1000);

    const rawRecords = (recData as unknown as AttendanceRecord[]) || [];
    const mapped = rawRecords.map((r) => {
      const emp = empRecord || r.employees;
      let rec = { ...r, employees: emp };
      if (!rec.work_location_id && emp?.default_work_location_id) {
        const locId = emp.default_work_location_id;
        const locObj = cachedWorkLocs?.find((wl) => wl.id === locId);
        rec = { ...rec, work_location_id: locId, work_location: locObj ? { id: locObj.id, name: locObj.name } : null };
      }
      return rec;
    });

    return { records: mapped, employees: [empRecord] };
  }

  return { records: [], employees: [] };
}
