import React from "react";
import type { Employee, LeaveTypeBalanceStats } from "../../types";
import { LeaveEmployeeAutocomplete } from "./LeaveEmployeeAutocomplete";
import { LeaveEmployeeDetailsCard } from "./LeaveEmployeeDetailsCard";
import { LeaveFormSection } from "./LeaveFormSection";
import { LeaveFormTypeBalances } from "./LeaveFormTypeBalances";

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
  /** Balances for the chosen leave type; the summary sits under the selected employee's details. */
  currentStats?: LeaveTypeBalanceStats;
  leaveTypeLabel?: string;
  isProbation?: boolean;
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
  currentStats,
  leaveTypeLabel,
  isProbation,
}: LeaveFormEmployeeSectionProps) {
  return (
    <LeaveFormSection title="EMPLOYEE INFO">
      {(isEmployeeSelectorEditable || !selectedEmployee) && (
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
      )}

      {selectedEmployee && (
        <div className={isEmployeeSelectorEditable ? "mt-4 hidden space-y-4 md:block" : "space-y-4"}>
          <LeaveEmployeeDetailsCard
            selectedEmployee={selectedEmployee}
            supervisorName={supervisorName}
            headOfDepartmentName={headOfDepartmentName}
          />

          {currentStats && leaveTypeLabel && (
            <LeaveFormTypeBalances currentStats={currentStats} leaveTypeLabel={leaveTypeLabel} isProbation={isProbation} />
          )}
        </div>
      )}
    </LeaveFormSection>
  );
}
