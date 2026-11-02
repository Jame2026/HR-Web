import { api } from "@/shared/lib/apiClient";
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
  recordEmployees: Employee[];
}

interface ApiResponse {
  employees: Employee[];
  recordEmployees?: Employee[];
  records: AttendanceRecord[];
}

function filterLineManagerEmployees(employees: Employee[], manager: Employee, userEmail?: string): Employee[] {
  const myId = manager.id;
  const myName = `${manager.last_name || ""} ${manager.first_name || ""}`.trim().toLowerCase();
  const myDisplayName = (manager.display_name || manager.full_name || myName).trim().toLowerCase();
  const myEmail = (userEmail || "").toLowerCase().trim();
  const myDept = (manager.department || "").trim().toLowerCase();
  const myDiv = (manager.division || "").trim().toLowerCase();

  return employees.filter((e) => {
    if (e.id === myId || e.reports_to === myId) return true;
    const eLm = (e.line_manager || "").trim().toLowerCase();
    if (eLm && (eLm === myName || eLm === myDisplayName || eLm === myEmail)) return true;
    if (myDept && e.department && e.department.trim().toLowerCase() === myDept) return true;
    if (myDiv && e.division && e.division.trim().toLowerCase() === myDiv) return true;
    return false;
  });
}

export async function fetchAttendanceFromDb(params: FetchAttendanceParams): Promise<FetchAttendanceResult> {
  const {
    targetBranch,
    isLeader,
    canViewAllBranches,
    isLineManager,
    isPartnerBranchBlocked,
    empRecord,
    cachedWorkLocs,
  } = params;

  if (!canViewAllBranches && (isPartnerBranchBlocked || !targetBranch)) {
    return { records: [], employees: [], recordEmployees: [] };
  }

  if (isLeader) {
    const query = new URLSearchParams();
    if (!canViewAllBranches && targetBranch) query.set("branchId", targetBranch);
    if (canViewAllBranches && targetBranch) query.set("branchId", targetBranch);

    const qs = query.toString();
    const result = await api.get<ApiResponse>(`/attendance/employees-with-records${qs ? `?${qs}` : ""}`);

    let empList = result.employees as Employee[];
    let recordEmpList = (result.recordEmployees || result.employees) as Employee[];

    if (isLineManager && empRecord) {
      empList = filterLineManagerEmployees(empList, empRecord, params.userEmail);
      recordEmpList = filterLineManagerEmployees(recordEmpList, empRecord, params.userEmail);
    }

    empList.sort((a, b) => compareBiometricIds(a.biometric_user_id, b.biometric_user_id));

    const empMap = new Map(recordEmpList.map((e) => [e.id, e]));
    const empIdSet = new Set(recordEmpList.map((e) => e.id));

    const rawRecords = (result.records as AttendanceRecord[]).filter((r) => empIdSet.has(r.employee_id));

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

    return { records: mapped, employees: empList, recordEmployees: recordEmpList };
  }

  // Regular employee view — fetch only own records
  if (empRecord) {
    const query = new URLSearchParams();
    query.set("branchId", empRecord.branch_id || "");
    const result = await api.get<ApiResponse>(`/attendance/employees-with-records?${query.toString()}`);

    const myRecords = (result.records as AttendanceRecord[]).filter((r) => r.employee_id === empRecord.id);

    const mapped = myRecords.map((r) => {
      const emp = empRecord || r.employees;
      let rec = { ...r, employees: emp };
      if (!rec.work_location_id && emp?.default_work_location_id) {
        const locId = emp.default_work_location_id;
        const locObj = cachedWorkLocs?.find((wl) => wl.id === locId);
        rec = { ...rec, work_location_id: locId, work_location: locObj ? { id: locObj.id, name: locObj.name } : null };
      }
      return rec;
    });

    return { records: mapped, employees: [empRecord], recordEmployees: [empRecord] };
  }

  return { records: [], employees: [], recordEmployees: [] };
}
