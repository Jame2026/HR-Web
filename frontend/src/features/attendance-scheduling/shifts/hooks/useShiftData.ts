import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback, useEffect, useMemo } from "react";
import { api } from "@/shared/lib/apiClient";
import { useBranchScope } from "@/context/BranchContext";
import { toast } from "@/components/Toast";
import type { Shift, ShiftAssignment, Branch, Employee } from "../types";

export function useShiftData() {
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [assignments, setAssignments] = useState<ShiftAssignment[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);

  const { isSuperAdmin, effectiveBranchId, userBranchId, userBranchName, targetBranch, isPartnerBranchBlocked } = useBranchScope();

  const loadData = useCallback(async () => {
    if (isPartnerBranchBlocked || !targetBranch) {
      setShifts([]);
      setAssignments([]);
      setBranches([]);
      setEmployees([]);
      setLoading(false);
      return;
    }

    try {
      const managedShiftsQuery = api.get<any>(`/reference/managed-shifts?branchId=${encodeURIComponent(targetBranch)}`);

      const empQuery = api.get<any[]>(`/employees/directory?branchId=${encodeURIComponent(targetBranch)}`);
      const branchQuery = api.get<any[]>(`/reference/branches?branchId=${encodeURIComponent(targetBranch)}`);

      const [{ shifts: s, assignments: a }, b, e] = await Promise.all([
        managedShiftsQuery,
        branchQuery,
        empQuery,
      ]);

      const rawShifts = s || [];
      const shiftIds = new Set(rawShifts.map((sh) => sh.id));
      const filteredAssignments = (a || []).filter((x: any) => shiftIds.has(x.shift_id) || x.employees?.branch_id === targetBranch)
        .map((x: any) => ({ ...x, employee: x.employees }));

      const shiftList = rawShifts.map((sh) => ({
        ...sh,
        assignmentCount: filteredAssignments.filter((x: any) => x.shift_id === sh.id).length,
      }));

      setShifts(shiftList);
      setAssignments(filteredAssignments);
      setBranches((b || []).filter((branch: any) => branch.id === targetBranch));
      setEmployees(e || []);
    } catch (err) {
      console.error("Failed to load shift data:", err);
      toast(appUiText("Error"), appUiText("Could not load shift schedules"), "error");
    } finally {
      setLoading(false);
    }
  }, [isPartnerBranchBlocked, targetBranch]);

  const departments = useMemo(() => {
    const fromShifts = shifts.map((s) => s.department).filter(Boolean);
    const fromEmployees = employees.map((e) => e.department).filter(Boolean);
    return [...new Set([...fromShifts, ...fromEmployees])].sort((a, b) => a.localeCompare(b));
  }, [shifts, employees]);

  useEffect(() => {
    loadData();
  }, [effectiveBranchId, loadData]);

  return {
    shifts,
    setShifts,
    assignments,
    setAssignments,
    branches,
    employees,
    loading,
    departments,
    isSuperAdmin,
    effectiveBranchId,
    userBranchId,
    userBranchName,
    targetBranch,
    isPartnerBranchBlocked,
    loadData,
  };
}
