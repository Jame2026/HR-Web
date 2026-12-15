import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { compareBiometricIds } from "@/lib/biometricUtils";
import type { Employee, NewRecord } from "../types";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { ChangeStatusEmployeeSection } from "@/features/employees-hr/employees/components/change-status/ChangeStatusEmployeeSection";
import { ChangeStatusEmployeeSummary } from "@/features/employees-hr/employees/components/change-status/ChangeStatusEmployeeSummary";

interface WarningEmployeeFieldProps {
  employees: Employee[];
  newRecord: NewRecord;
  handleFieldChange: (field: keyof NewRecord, value: any) => void;
  activeBranchId?: string | null;
}

export const WarningEmployeeField = memo(function WarningEmployeeField({
  employees,
  newRecord,
  handleFieldChange,
}: WarningEmployeeFieldProps) {
  const empDropdownRef = useRef<HTMLDivElement>(null);
  const [isEmpDropdownOpen, setIsEmpDropdownOpen] = useState(false);

  const selectedEmployee = useMemo(
    () => employees.find((x) => x.id === newRecord.employee_id) || null,
    [employees, newRecord.employee_id]
  );

  const [empSearchQuery, setEmpSearchQuery] = useState(() =>
    selectedEmployee ? formatKhmerFullName(selectedEmployee) : ""
  );

  useEffect(() => {
    setEmpSearchQuery(selectedEmployee ? formatKhmerFullName(selectedEmployee) : "");
  }, [selectedEmployee]);

  useEffect(() => {
    if (!isEmpDropdownOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (empDropdownRef.current && !empDropdownRef.current.contains(event.target as Node)) {
        setIsEmpDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [isEmpDropdownOpen]);

  const sortedEmployees = useMemo(() => {
    const list = [...employees];
    list.sort((a, b) => {
      const idComp = compareBiometricIds(a.employee_id, b.employee_id);
      if (idComp !== 0) return idComp;
      return formatKhmerFullName(a).localeCompare(formatKhmerFullName(b));
    });
    return list;
  }, [employees]);

  const filteredEmployees = useMemo(() => {
    const q = empSearchQuery.trim().toLowerCase();
    if (!q) return sortedEmployees;
    return sortedEmployees.filter((emp) => {
      const name = formatKhmerFullName(emp).toLowerCase();
      const role = (emp.position || emp.role || "").toLowerCase();
      const dept = (emp.department || "").toLowerCase();
      const empId = (emp.employee_id || "").toString().toLowerCase();
      return name.includes(q) || role.includes(q) || dept.includes(q) || empId.includes(q);
    });
  }, [sortedEmployees, empSearchQuery]);

  const handleSearchChange = useCallback(
    (query: string) => {
      setEmpSearchQuery(query);
      if (selectedEmployee && query !== formatKhmerFullName(selectedEmployee)) {
        handleFieldChange("employee_id", "");
      }
    },
    [selectedEmployee, handleFieldChange]
  );

  const handleSelectEmployee = useCallback(
    (emp: Employee) => {
      handleFieldChange("employee_id", emp.id);
      if (emp.branch_id) {
        handleFieldChange("branch_id", emp.branch_id);
      }
      setEmpSearchQuery(formatKhmerFullName(emp));
      setIsEmpDropdownOpen(false);
    },
    [handleFieldChange]
  );

  return (
    <>
      <ChangeStatusEmployeeSection
        empSearchQuery={empSearchQuery}
        setEmpSearchQuery={handleSearchChange}
        isEmpDropdownOpen={isEmpDropdownOpen}
        setIsEmpDropdownOpen={setIsEmpDropdownOpen}
        empDropdownRef={empDropdownRef}
        filteredEmployees={filteredEmployees}
        selectedEmpId={newRecord.employee_id}
        onSelectEmployee={handleSelectEmployee}
      />

      {selectedEmployee && <ChangeStatusEmployeeSummary employee={selectedEmployee} />}
    </>
  );
});
