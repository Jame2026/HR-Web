import { useState, useEffect, useCallback, useMemo } from "react";
import { api } from "@/shared/lib/apiClient";
import { useAuth } from "@/context/AuthContext";
import { usePermissions, isBootstrapAdminEmail } from "@/hooks/usePermissions";
import { useBranchScope } from "@/context/BranchContext";
import { WORKABLE_STATUSES } from "../constants";
import type { Task, Employee } from "../types";
import { isPhoneSyntheticEmail } from "@/lib/phoneUtils";

export function useTasksData() {
  const { user } = useAuth();
  const { role, isAdmin } = usePermissions();
  const { isSuperAdmin, isBranchAdmin, effectiveBranchId, userBranchId, userBranchName, targetBranch, isPartnerBranchBlocked } = useBranchScope();

  const isSuper = (isSuperAdmin || isAdmin || isBootstrapAdminEmail(user?.email) || role?.allowed_modules.includes("*")) && !isPartnerBranchBlocked;

  const [tasks, setTasks] = useState<Task[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentEmployee, setCurrentEmployee] = useState<Employee | null>(null);
  const [currentEmployeeId, setCurrentEmployeeId] = useState<string | null>(null);

  const fetchCurrentEmployee = useCallback(async () => {
    if (!user?.email || isPartnerBranchBlocked) {
      setCurrentEmployeeId(null);
      setCurrentEmployee(null);
      return;
    }
    const rows = await api.get<Employee[]>(`/employees/directory?search=${encodeURIComponent(user.email)}`).catch(() => []);
    const data = rows && rows.length > 0
      ? ((isPhoneSyntheticEmail(user.email)
          ? rows.find((r: any) => !r.email || isPhoneSyntheticEmail(r.email))
          : rows.find((r: any) => r.email?.toLowerCase() === user.email.toLowerCase())) || rows[0])
      : null;
    if (data) {
      setCurrentEmployeeId(data.id);
      setCurrentEmployee(data as Employee);
    } else {
      setCurrentEmployeeId(null);
      setCurrentEmployee(null);
    }
  }, [user?.email, isPartnerBranchBlocked]);

  const fetchEmployees = useCallback(async () => {
    if (isPartnerBranchBlocked) {
      setEmployees([]);
      return;
    }
    const params = new URLSearchParams();
    if (targetBranch) params.set("branchId", targetBranch);
    const data = await api.get<Employee[]>(`/employees/directory${params.size ? `?${params}` : ""}`).catch(() => []);
    if (data) {
      let list = data.filter((employee) => WORKABLE_STATUSES.includes(employee.status || "active"));
      list.sort((a, b) => a.first_name.localeCompare(b.first_name));
      if (currentEmployee && !list.some((e) => e.id === currentEmployee.id)) {
        list.push(currentEmployee as any);
      }
      setEmployees(list);
    }
  }, [isPartnerBranchBlocked, targetBranch, currentEmployee]);

  const fetchTasks = useCallback(async () => {
    if (isPartnerBranchBlocked) {
      setTasks([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (targetBranch) params.set("branchId", targetBranch);
      const data = await api.get<Task[]>(`/tasks${params.size ? `?${params}` : ""}`);
      setTasks(data);
    } catch {
      setTasks([]);
    } finally { setLoading(false); }
  }, [isPartnerBranchBlocked, targetBranch]);

  useEffect(() => {
    fetchCurrentEmployee();
  }, [fetchCurrentEmployee]);

  useEffect(() => {
    fetchEmployees();
    fetchTasks();
  }, [fetchEmployees, fetchTasks]);

  const resolvedCurrentEmployee = useMemo(() => {
    return currentEmployee || employees.find((e) => e.id === currentEmployeeId) || null;
  }, [currentEmployee, employees, currentEmployeeId]);

  const directSubordinates = useMemo(() => {
    if (!currentEmployeeId) return [];
    return employees.filter((e) => e.reports_to === currentEmployeeId);
  }, [employees, currentEmployeeId]);

  const isManager = useMemo(() => {
    if (isSuper || isBranchAdmin) return true;
    if (directSubordinates.length > 0) return true;
    const roleName = (role?.name || resolvedCurrentEmployee?.role || "").toLowerCase();
    return (
      roleName.includes("manager") ||
      roleName.includes("lead") ||
      roleName.includes("head") ||
      roleName.includes("supervisor") ||
      Boolean(role?.task_view_own_branch)
    );
  }, [isSuper, isBranchAdmin, directSubordinates.length, role, resolvedCurrentEmployee]);

  // Managed employees: For Super Admin/Branch Admin = all in branch, For Manager = self + subordinates + department team, For regular employee = self
  const managedEmployees = useMemo(() => {
    if (!currentEmployeeId || employees.length === 0) return employees;
    if (isSuper || isBranchAdmin) {
      return employees;
    }

    if (isManager) {
      const myEmp = resolvedCurrentEmployee;
      return employees.filter(
        (e) =>
          e.id === currentEmployeeId ||
          e.reports_to === currentEmployeeId ||
          (myEmp?.department && e.department === myEmp.department)
      );
    }

    const myEmp = resolvedCurrentEmployee;
    return myEmp ? [myEmp] : employees;
  }, [employees, currentEmployeeId, resolvedCurrentEmployee, isSuper, isBranchAdmin, isManager]);

  const managedEmployeeIds = useMemo(() => {
    return new Set(managedEmployees.map((e) => e.id));
  }, [managedEmployees]);

  // Scoped tasks visible to this user
  const scopedTasks = useMemo(() => {
    if (isPartnerBranchBlocked) return [];
    if (isSuper || isBranchAdmin) {
      return tasks;
    }
    if (isManager) {
      return tasks.filter(
        (t) =>
          t.assigned_to === currentEmployeeId ||
          t.assigned_by === currentEmployeeId ||
          managedEmployeeIds.has(t.assigned_to)
      );
    }
    return tasks.filter((t) => t.assigned_to === currentEmployeeId || t.assigned_by === currentEmployeeId);
  }, [tasks, isPartnerBranchBlocked, isSuper, isBranchAdmin, isManager, currentEmployeeId, managedEmployeeIds]);

  return {
    user,
    role,
    isAdmin: isSuper,
    isSuperAdmin,
    isPartnerBranchBlocked,
    userBranchId,
    userBranchName,
    targetBranch,
    isManager,
    hasSubordinates: directSubordinates.length > 0,
    directSubordinates,
    tasks: scopedTasks,
    allRawTasks: tasks,
    setTasks,
    employees,
    managedEmployees,
    assignableEmployees: managedEmployees,
    loading,
    currentEmployeeId,
    currentEmployee: resolvedCurrentEmployee,
    fetchTasks,
  };
}
