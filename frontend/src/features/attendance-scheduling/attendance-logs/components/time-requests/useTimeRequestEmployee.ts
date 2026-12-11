import { useEffect, useMemo, useRef, useState } from "react";
import type { Employee } from "../../types";
import { api } from "@/shared/lib/apiClient";
import { formatKhmerFullName } from "@/shared/lib/employeeName";

/**
 * Manage employee selection and supervisor/HR lookup, ignoring stale responses.
 */
export function useTimeRequestEmployee(employees: Employee[], currentEmployee: Employee | null, isSelfRequest: boolean) {
  const [chosenEmployeeId, setChosenEmployeeId] = useState<string>("");
  const selectedEmployeeId = isSelfRequest ? currentEmployee?.id || "" : chosenEmployeeId;
  const [employeeSearchQuery, setEmployeeSearchQuery] = useState<string>("");
  const [isEmployeeDropdownOpen, setIsEmployeeDropdownOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [employeeFullDetails, setEmployeeFullDetails] = useState<any>(null);

  // Approver states
  const [directSupervisor, setDirectSupervisor] = useState<Employee | null>(null);
  const [hrApprover, setHrApprover] = useState<Employee | null>(null);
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
    setDirectSupervisor(null);
    setHrApprover(null);
    setEmployeeFullDetails(null);
    if (!selectedEmployeeId) {
      setLoadingApprovers(false);
      return;
    }

    setLoadingApprovers(true);
    /**
     * Find a non-self supervisor or HR fallback, ignoring cancelled lookups.
     */
    const loadApprovers = async () => {
      try {
        let empData: Employee | null = employees.find((e) => e.id === selectedEmployeeId) || null;
        if (!empData) {
          empData = await api.get<Employee>(`/employees/${selectedEmployeeId}`).catch(() => null);
        }
        if (!cancelled && empData) {
          setEmployeeFullDetails(empData);
        }
        const supervisorId = empData?.reports_to;
        let supervisor: Employee | null = null;
        if (supervisorId && supervisorId !== selectedEmployeeId) {
          supervisor = employees.find((employee) => employee.id === supervisorId) || null;
          if (!supervisor) {
            supervisor = await api.get<Employee>(`/employees/${supervisorId}`).catch(() => null);
          }
        }
        const hrMember = employees.find(
          (employee) => employee.id !== selectedEmployeeId &&
            (/hr|human resource/i.test(employee.department || "") || /hr|director|executive/i.test(employee.role || "")),
        ) || null;
        if (cancelled) return;
        setDirectSupervisor(supervisor);
        setHrApprover(hrMember);
      } catch (error) {
        if (!cancelled) console.error("Failed to load approvers:", error);
      } finally {
        if (!cancelled) setLoadingApprovers(false);
      }
    };
    void loadApprovers();
    return () => { cancelled = true; };
  }, [selectedEmployeeId, employees]);

  const assignedApprover = directSupervisor || hrApprover;

  const activeEmployee = (employeeFullDetails && employeeFullDetails.id === selectedEmployeeId)
    ? employeeFullDetails
    : selectedEmployee;

  const supervisorDisplayName = directSupervisor
    ? (directSupervisor.display_name || `${directSupervisor.first_name} ${directSupervisor.last_name}`)
    : (activeEmployee?.line_manager || undefined);

  const headOfDepartmentDisplayName = (activeEmployee as any)?.head_of_department || undefined;

  return { selectedEmployeeId, selectedEmployee, setChosenEmployeeId, employeeSearchQuery, setEmployeeSearchQuery, isEmployeeDropdownOpen, setIsEmployeeDropdownOpen, highlightedIndex, setHighlightedIndex, dropdownRef, filteredEmployees, loadingApprovers, assignedApprover, activeEmployee, supervisorDisplayName, headOfDepartmentDisplayName };
}
