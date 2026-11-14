import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { Employee } from "../../types";
import { LeaveEmployeeAutocomplete } from "./LeaveEmployeeAutocomplete";
import { LeaveEmployeeDetailsCard } from "./LeaveEmployeeDetailsCard";

interface LeaveFormEmployeeSectionProps {
  selectedEmployee: Employee | null;
  isEmployeeSelectorEditable: boolean;
  isEmpDropdownOpen: boolean;
  setIsEmpDropdownOpen: React.Dispatch<React.SetStateAction<boolean>>;
  empDropdownRef: React.RefObject<HTMLDivElement | null>;
  employeeSearch: string;
  setEmployeeSearch: (val: string) => void;
  filteredEmployees: Employee[];
  activeEmpId: string;
  onSelectEmployee: (empId: string) => void;
  supervisorName?: string;
  headOfDepartmentName?: string;
}

export function LeaveFormEmployeeSection({
  selectedEmployee,
  isEmployeeSelectorEditable,
  isEmpDropdownOpen,
  setIsEmpDropdownOpen,
  empDropdownRef,
  employeeSearch,
  setEmployeeSearch,
  filteredEmployees,
  activeEmpId,
  onSelectEmployee,
  supervisorName,
  headOfDepartmentName,
}: LeaveFormEmployeeSectionProps) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-4 w-full">
      <div>
        <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">{$ui("EMPLOYEE INFO")}</h3>
      </div>

      <LeaveEmployeeAutocomplete
        selectedEmployee={selectedEmployee}
        isEmployeeSelectorEditable={isEmployeeSelectorEditable}
        isEmpDropdownOpen={isEmpDropdownOpen}
        setIsEmpDropdownOpen={setIsEmpDropdownOpen}
        empDropdownRef={empDropdownRef}
        employeeSearch={employeeSearch}
        setEmployeeSearch={setEmployeeSearch}
        filteredEmployees={filteredEmployees}
        activeEmpId={activeEmpId}
        onSelectEmployee={onSelectEmployee}
      />

      {selectedEmployee && (
        <LeaveEmployeeDetailsCard
          selectedEmployee={selectedEmployee}
          supervisorName={supervisorName}
          headOfDepartmentName={headOfDepartmentName}
        />
      )}
    </div>
  );
}
