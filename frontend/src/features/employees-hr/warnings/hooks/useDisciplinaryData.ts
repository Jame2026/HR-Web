import { useState, useCallback, useEffect } from "react";
import { compareBiometricIds } from "@/lib/biometricUtils";
import type { Branch, Employee, DisciplinaryRecord } from "../types";
import { recordTable } from "@/shared/api/recordTable";
import { asResult, listBranches } from "@/shared/api/recordLookups";
import { api } from "@/shared/lib/apiClient";

interface UseDisciplinaryDataProps {
  targetBranch: string | null;
  isPartnerBranchBlocked: boolean;
  isLeader: boolean;
  isSuperAdmin: boolean;
  myEmployeeId?: string;
}

const DEFAULT_EMPLOYEE_TYPES = ["FULL-TIME", "HOD", "INTERNSHIP", "PART-TIME"];
const DEFAULT_EMPLOYEE_LEVELS = ["Intern", "Junior", "Mid-level", "Senior", "Lead", "Manager", "Director", "Executive"];

export function useDisciplinaryData({
  targetBranch,
  isLeader,
  isSuperAdmin,
  myEmployeeId,
}: UseDisciplinaryDataProps) {
  const [records, setRecords] = useState<DisciplinaryRecord[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [workLocations, setWorkLocations] = useState<{ id: string; name: string; branch_id: string }[]>([]);
  const [departments, setDepartments] = useState<string[]>([]);
  const [divisions, setDivisions] = useState<string[]>([]);
  const [positions, setPositions] = useState<string[]>([]);
  const [employeeTypes] = useState<string[]>(DEFAULT_EMPLOYEE_TYPES);
  const [employeeLevels, setEmployeeLevels] = useState<string[]>(DEFAULT_EMPLOYEE_LEVELS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadLookup = async (path: string, setter: (vals: string[]) => void, fallback: string[] = []) => {
      const { data, error } = await asResult(api.get<Array<{ name?: string | null }>>(`/reference/${path}`));
      if (!error && data) {
        const vals = Array.from(new Set(data.map((d) => d.name).filter(Boolean))) as string[];
        vals.sort((a, b) => a.localeCompare(b));
        setter(vals.length > 0 ? vals : fallback);
      } else if (fallback.length > 0) {
        setter(fallback);
      }
    };

    api.get<{ id: string; name: string; branch_id: string }[]>("/reference/work-locations")
      .then(setWorkLocations).catch(() => {});
    loadLookup("departments", setDepartments);
    loadLookup("divisions", setDivisions);
    loadLookup("positions", setPositions);
    loadLookup("employee-levels", setEmployeeLevels, DEFAULT_EMPLOYEE_LEVELS);
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      // 1. Fetch Branches
      const { data: bData } = await asResult(listBranches());

      const branchList = (bData as Branch[]) || [];
      setBranches(branchList);

      // 2. Fetch all employees across the full directory
      const { data: empData, error: empErr } = await asResult(api.get<any[]>("/employees/directory"));

      if (empErr) console.warn("Disciplinary employees query error:", empErr);

      const rawEmpList = empData || [];
      const empList: Employee[] = rawEmpList.map((e: any) => {
        const fullName =
          e.display_name?.trim() ||
          e.full_name?.trim() ||
          `${e.last_name || ""} ${e.first_name || ""}`.trim() ||
          "Employee";
        return {
          id: e.id,
          first_name: e.first_name,
          last_name: e.last_name,
          display_name: e.display_name,
          full_name: fullName,
          kh_name: e.kh_name,
          department: e.department || "General",
          role: e.position || e.role || "Staff",
          avatar_url: e.avatar_url,
          branch_id: e.branch_id,
          employee_id: e.biometric_user_id || e.employee_code || e.id.substring(0, 8).toUpperCase(),
          branches: Array.isArray(e.branches) ? e.branches[0] : e.branches,
        };
      });

      empList.sort((a, b) => {
        const idComp = compareBiometricIds(a.employee_id, b.employee_id);
        if (idComp !== 0) return idComp;
        return `${a.last_name} ${a.first_name}`.localeCompare(`${b.last_name} ${b.first_name}`);
      });

      setEmployees(empList);
      const empIds = empList.map((e) => e.id);

      // 3. Fetch Disciplinary & Warning Records
      let recordList: DisciplinaryRecord[] = [];
      const query = recordTable("disciplinary_records")
        .select("*, employees(id, first_name, last_name, department, role, avatar_url, branch_id, biometric_user_id, branches(id, name))")
        .is("deleted_at", null);

      let scopedQuery = query;
      if (isSuperAdmin) {
        // SuperAdmin sees all disciplinary and warning records
      } else if (isLeader && targetBranch && targetBranch !== "all") {
        scopedQuery = scopedQuery.where((row) => !row.branch_id || row.branch_id === targetBranch);
      } else {
        const staffId = myEmployeeId || empIds[0];
        if (staffId) {
          scopedQuery = scopedQuery.eq("employee_id", staffId);
        }
      }

      const { data: rData, error: rErr } = await scopedQuery.order("created_at", { ascending: false });
      if (rErr) {
        console.warn("Scoped disciplinary query fallback:", rErr);
        const { data: fallbackData } = await recordTable("disciplinary_records")
          .select("*, employees(id, first_name, last_name, department, role, avatar_url, branch_id, biometric_user_id, branches(id, name))")
          .is("deleted_at", null)
          .order("created_at", { ascending: false });

        const rawList = (fallbackData as unknown as DisciplinaryRecord[]) || [];
        if (targetBranch && targetBranch !== "all" && !isSuperAdmin) {
          recordList = rawList.filter((r: any) => !r.branch_id || r.branch_id === targetBranch || r.employees?.branch_id === targetBranch);
        } else {
          recordList = rawList;
        }
      } else {
        recordList = (rData as unknown as DisciplinaryRecord[]) || [];
      }

      const empMap = new Map(
        rawEmpList.map((e: any) => [
          e.id,
          {
            ...e,
            branches: Array.isArray(e.branches) ? e.branches[0] : e.branches,
            work_locations: Array.isArray(e.work_locations) ? e.work_locations[0] : e.work_locations,
          },
        ]),
      );

      setRecords(
        recordList.map((r: any) => {
          const liveEmp = empMap.get(r.employee_id) || (r.employees?.id ? empMap.get(r.employees.id) : null);
          return liveEmp ? { ...r, employees: { ...r.employees, ...liveEmp } } : r;
        }),
      );
    } catch (err) {
      console.error("Failed to load disciplinary data:", err);
    } finally {
      setLoading(false);
    }
  }, [targetBranch, isLeader, isSuperAdmin, myEmployeeId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return {
    records,
    setRecords,
    employees,
    branches,
    workLocations,
    departments,
    divisions,
    positions,
    employeeTypes,
    employeeLevels,
    loading,
    fetchData,
  };
}
