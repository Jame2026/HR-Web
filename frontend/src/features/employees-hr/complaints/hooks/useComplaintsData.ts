import { useState, useCallback, useEffect, useMemo } from "react";
import { useBranchScope } from "@/context/BranchContext";
import { usePermissions } from "@/features/auth";
import { useMyEmployee } from "@/hooks/useMyEmployee";
import type { ComplaintSuggestion, ComplaintStats } from "../types";
import { recordTable } from "@/shared/api/recordTable";
import { asResult, listBranches } from "@/shared/api/recordLookups";
import { api } from "@/shared/lib/apiClient";

const DEFAULT_EMPLOYEE_TYPES = ["FULL-TIME", "HOD", "INTERNSHIP", "PART-TIME"];
const DEFAULT_EMPLOYEE_LEVELS = ["Intern", "Junior", "Mid-level", "Senior", "Lead", "Manager", "Director", "Executive"];

function splitLowerList(value: string): string[] {
  return value.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
}

function splitList(value: string): string[] {
  return value.split(",").map((s) => s.trim()).filter(Boolean);
}

export function useComplaintsData() {
  const { targetBranch, userBranchId, isPartnerBranchBlocked } = useBranchScope();
  const { isEmployee, isAdmin, isSuperAdmin, isLineManager } = usePermissions();
  const { employee: myEmployee } = useMyEmployee();
  const activeBranch = targetBranch || userBranchId || null;

  const [records, setRecords] = useState<ComplaintSuggestion[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterDateOption, setFilterDateOption] = useState<string>("all");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [filterBranch, setFilterBranch] = useState("");
  const [filterWorkLocation, setFilterWorkLocation] = useState("all");
  const [filterDivision, setFilterDivision] = useState("");
  const [filterDept, setFilterDept] = useState("");
  const [filterRole, setFilterRole] = useState("");
  const [filterEmployeeType, setFilterEmployeeType] = useState("");
  const [filterEmployeeLevel, setFilterEmployeeLevel] = useState("");

  // Reference options for FilterFlyoutMenu
  const [branches, setBranches] = useState<{ id: string; name: string }[]>([]);
  const [workLocations, setWorkLocations] = useState<{ id: string; name: string; branch_id: string }[]>([]);
  const [departments, setDepartments] = useState<string[]>([]);
  const [divisions, setDivisions] = useState<string[]>([]);
  const [positions, setPositions] = useState<string[]>([]);
  const [employeeTypes] = useState<string[]>(DEFAULT_EMPLOYEE_TYPES);
  const [employeeLevels, setEmployeeLevels] = useState<string[]>(DEFAULT_EMPLOYEE_LEVELS);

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

    listBranches().then(setBranches).catch(() => {});
    api.get<{ id: string; name: string; branch_id: string }[]>("/reference/work-locations")
      .then(setWorkLocations).catch(() => {});
    loadLookup("departments", setDepartments);
    loadLookup("divisions", setDivisions);
    loadLookup("positions", setPositions);
    loadLookup("employee-levels", setEmployeeLevels, DEFAULT_EMPLOYEE_LEVELS);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);

    let query = recordTable("complaints_suggestions")
      .select(
        `*,
         employees(first_name, last_name, role, department, avatar_url, branch_id),
         branches(id, name)`
      )
      .order("entry_date", { ascending: false })
      .order("created_at", { ascending: false });

    // Scoping for employees / partner branches
    if (isEmployee && !isAdmin && !isSuperAdmin && !isLineManager && myEmployee?.id) {
      query = query.eq("employee_id", myEmployee.id);
    } else if (isPartnerBranchBlocked && activeBranch) {
      query = query.eq("branch_id", activeBranch);
    }

    const [{ data, error }, employees] = await Promise.all([
      query,
      api.get<any[]>("/employees/directory").catch(() => []),
    ]);
    if (!error && data) {
      const empMap = new Map(
        (employees || []).map((e: any) => [
          e.id,
          {
            ...e,
            branches: Array.isArray(e.branches) ? e.branches[0] : e.branches || null,
            work_locations: Array.isArray(e.work_locations) ? e.work_locations[0] : e.work_locations || null,
          },
        ]),
      );
      const enriched = (data as any[]).map((r) => {
        if (r.show_identity === false) return r;
        const liveEmp = empMap.get(r.employee_id) || (r.employees?.id ? empMap.get(r.employees.id) : null);
        return liveEmp ? { ...r, employees: { ...r.employees, ...liveEmp } } : r;
      });
      setRecords(enriched as ComplaintSuggestion[]);
    } else {
      setRecords([]);
    }
    setLoading(false);
  }, [activeBranch, isPartnerBranchBlocked, isEmployee, isAdmin, isSuperAdmin, isLineManager, myEmployee?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Filtered view
  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const branchIds = filterBranch && filterBranch !== "all" ? splitList(filterBranch) : [];
    const locIds = filterWorkLocation && filterWorkLocation !== "all" ? splitList(filterWorkLocation) : [];
    const divs = splitLowerList(filterDivision);
    const deptsArr = splitLowerList(filterDept);
    const rolesArr = splitLowerList(filterRole);
    const typesArr = splitLowerList(filterEmployeeType);
    const levelsArr = splitLowerList(filterEmployeeLevel);

    return records.filter((r) => {
      const emp = r.employees as any;
      if (q) {
        const empName = r.show_identity === false
          ? "anonymous"
          : `${emp?.last_name ?? ""} ${emp?.first_name ?? ""}`.toLowerCase();
        const subj = (r.subject || "").toLowerCase();
        const det = (r.details || "").toLowerCase();
        const tgt = (r.target_to || "").toLowerCase();
        const rem = (r.remark ?? "").toLowerCase();
        const sug = (r.suggestion ?? "").toLowerCase();

        if (
          !empName.includes(q) &&
          !subj.includes(q) &&
          !det.includes(q) &&
          !tgt.includes(q) &&
          !rem.includes(q) &&
          !sug.includes(q)
        ) {
          return false;
        }
      }

      if (filterStatus !== "all" && r.status !== filterStatus) return false;

      if (branchIds.length > 0) {
        const empBranch = emp?.branch_id || emp?.branches?.id || emp?.branches?.name || r.branch_id;
        const branchName = String(r.branches?.name || emp?.branches?.name || "").toLowerCase();
        if (!branchIds.some((b) => b === empBranch || b === r.branch_id || branchName === b.toLowerCase())) return false;
      }
      if (locIds.length > 0) {
        const empLoc = emp?.default_work_location_id || emp?.site || emp?.work_locations?.name;
        const locName = String(emp?.work_locations?.name ?? "").toLowerCase();
        if (!locIds.some((l) => l === empLoc || locName === l.toLowerCase())) return false;
      }
      if (divs.length > 0 && !divs.includes(String(emp?.division ?? "").toLowerCase())) return false;
      if (deptsArr.length > 0 && !deptsArr.includes(String(emp?.department ?? "").toLowerCase())) return false;
      if (rolesArr.length > 0) {
        const empRole = String(emp?.position || emp?.role || "").toLowerCase();
        if (!rolesArr.includes(empRole)) return false;
      }
      if (typesArr.length > 0 && !typesArr.includes(String(emp?.employment_type ?? "").toLowerCase())) return false;
      if (levelsArr.length > 0 && !levelsArr.includes(String(emp?.employee_level ?? "").toLowerCase())) return false;

      // Date range filtering
      if (filterDateOption && filterDateOption !== "all") {
        const rawDateStr = r.entry_date || r.created_at;
        if (!rawDateStr) return false;
        const entryD = new Date(rawDateStr);
        if (isNaN(entryD.getTime())) return false;

        const now = new Date();
        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

        if (filterDateOption === "today") {
          if (entryD < todayStart || entryD > todayEnd) return false;
        } else if (filterDateOption === "this_week") {
          const day = todayStart.getDay();
          const s = new Date(todayStart);
          s.setDate(todayStart.getDate() - (day === 0 ? 6 : day - 1));
          const e = new Date(s);
          e.setDate(s.getDate() + 6);
          e.setHours(23, 59, 59, 999);
          if (entryD < s || entryD > e) return false;
        } else if (filterDateOption === "this_month") {
          const s = new Date(now.getFullYear(), now.getMonth(), 1);
          const e = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
          if (entryD < s || entryD > e) return false;
        } else if (filterDateOption === "this_year") {
          const s = new Date(now.getFullYear(), 0, 1);
          const e = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
          if (entryD < s || entryD > e) return false;
        } else if (filterDateOption === "custom") {
          if (startDate) {
            const s = new Date(startDate);
            s.setHours(0, 0, 0, 0);
            if (entryD < s) return false;
          }
          if (endDate) {
            const e = new Date(endDate);
            e.setHours(23, 59, 59, 999);
            if (entryD > e) return false;
          }
        }
      }

      return true;
    });
  }, [
    records, searchQuery, filterStatus, filterDateOption, startDate, endDate,
    filterBranch, filterWorkLocation, filterDivision, filterDept,
    filterRole, filterEmployeeType, filterEmployeeLevel,
  ]);

  const stats: ComplaintStats = useMemo(() => {
    return {
      total: records.length,
      pending: records.filter((r) => r.status === "pending").length,
      inReview: records.filter((r) => r.status === "in_review").length,
      resolved: records.filter((r) => r.status === "resolved").length,
    };
  }, [records]);

  return {
    records,
    filtered,
    loading,
    stats,
    searchQuery,
    setSearchQuery,
    filterStatus,
    setFilterStatus,
    filterDateOption,
    setFilterDateOption,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    filterBranch, setFilterBranch,
    filterWorkLocation, setFilterWorkLocation,
    filterDivision, setFilterDivision,
    filterDept, setFilterDept,
    filterRole, setFilterRole,
    filterEmployeeType, setFilterEmployeeType,
    filterEmployeeLevel, setFilterEmployeeLevel,
    branches, workLocations, departments, divisions, positions, employeeTypes, employeeLevels,
    loadData,
  };
}
