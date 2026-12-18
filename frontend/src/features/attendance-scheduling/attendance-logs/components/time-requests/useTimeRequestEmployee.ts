import { useEffect, useMemo, useRef, useState } from "react";
import type { Employee } from "../../types";
import { api } from "@/shared/lib/apiClient";
import { formatKhmerFullName } from "@/shared/lib/employeeName";

/**
 * Manage employee selection and reporting-line lookup, ignoring stale responses.
 */
export function useTimeRequestEmployee(employees: Employee[], currentEmployee: Employee | null, isSelfRequest: boolean) {
  const [chosenEmployeeId, setChosenEmployeeId] = useState<string>("");
  const selectedEmployeeId = isSelfRequest ? currentEmployee?.id || "" : chosenEmployeeId;
  const [employeeSearchQuery, setEmployeeSearchQuery] = useState<string>("");
  const [isEmployeeDropdownOpen, setIsEmployeeDropdownOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [employeeFullDetails, setEmployeeFullDetails] = useState<Employee | null>(null);

  // Approver states
  const [assignedApprover, setAssignedApprover] = useState<Employee | null>(null);
  const [departmentHead, setDepartmentHead] = useState<Employee | null>(null);
  const [loadingApprovers, setLoadingApprovers] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);
  /**
   * Search employees by name, code, role, or department; show 50 initial suggestions.
   */
  const filteredEmployees = useMemo(() => {
    if (!employeeSearchQuery.trim()) return employees.slice(0, 50);
    const q = employeeSearchQuery.toLowerCase();
    return employees.filter((e) => {
      const name = `${e.first_name || ""} ${e.last_name || ""}`.toLowerCase();
      const formattedName = formatKhmerFullName(e).toLowerCase();
      const code = (e.employee_code || "").toLowerCase();
      const role = (e.role || (e as any).position || "").toLowerCase();
      const dept = (e.department || "").toLowerCase();
      return formattedName.includes(q) || name.includes(q) || code.includes(q) || role.includes(q) || dept.includes(q);
    });
  }, [employees, employeeSearchQuery]);

  /**
   * Selected employee object
   * Use the linked profile in self mode, otherwise the chosen employee.
   */
  const selectedEmployee = useMemo(() => {
    if (isSelfRequest) return currentEmployee;
    return employees.find((e) => e.id === selectedEmployeeId) || null;
  }, [isSelfRequest, currentEmployee, employees, selectedEmployeeId]);

  /**
   * Close dropdown on outside click
   * Register and clean up the employee dropdown's outside-click listener.
   */
  useEffect(() => {
    /**
     * Close employee suggestions when a click lands outside the dropdown.
     */
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsEmployeeDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  /**
   * Load approvers when employee changes
   * Clear stale profile and approver data before loading the selected employee.
   */
  useEffect(() => {
    let cancelled = false;
    setAssignedApprover(null);
    setDepartmentHead(null);
    setEmployeeFullDetails(null);
    if (!selectedEmployeeId) {
      setLoadingApprovers(false);
      return;
    }

    setLoadingApprovers(true);
    /**
     * Find the direct approver from the employee reporting line, ignoring cancelled lookups.
     */
    const loadApprovers = async () => {
      try {
        const empData = await api.get<Employee>(`/employees/${selectedEmployeeId}`).catch(() => selectedEmployee);
        if (cancelled) return;
        setEmployeeFullDetails(empData);
        const lookup = async (id?: string | null) => {
          if (!id) return null;
          if (id === selectedEmployeeId) return empData;
          return employees.find(person => person.id === id) ??
            await api.get<Employee>(`/employees/${id}`).catch(() => null);
        };
        const supervisor = lookup(empData?.reports_to);
        const head = empData?.head_of_department_id === empData?.reports_to
          ? supervisor : lookup(empData?.head_of_department_id);
        const [supervisorProfile, headProfile] = await Promise.all([supervisor, head]);
        if (cancelled) return;
        const approver = empData?.reports_to ? supervisorProfile : headProfile;
        setAssignedApprover(approver?.id === selectedEmployeeId ? null : approver);
        setDepartmentHead(headProfile);
      } catch (error) {
        if (!cancelled) console.error("Failed to load approvers:", error);
      } finally {
        if (!cancelled) setLoadingApprovers(false);
      }
    };
    void loadApprovers();
    return () => { cancelled = true; };
  }, [selectedEmployeeId, selectedEmployee, employees]);


  const activeEmployee = (employeeFullDetails && employeeFullDetails.id === selectedEmployeeId)
    ? employeeFullDetails
    : selectedEmployee;

  const supervisorDisplayName = assignedApprover && assignedApprover.id === activeEmployee?.reports_to
    ? formatKhmerFullName(assignedApprover)
    : (activeEmployee?.line_manager || undefined);

  const headOfDepartmentDisplayName = departmentHead && departmentHead.id === activeEmployee?.head_of_department_id
    ? formatKhmerFullName(departmentHead)
    : activeEmployee?.head_of_department || undefined;

  return { selectedEmployeeId, selectedEmployee, setChosenEmployeeId, employeeSearchQuery, setEmployeeSearchQuery, isEmployeeDropdownOpen, setIsEmployeeDropdownOpen, highlightedIndex, setHighlightedIndex, dropdownRef, filteredEmployees, loadingApprovers, assignedApprover, activeEmployee, supervisorDisplayName, headOfDepartmentDisplayName };
}
