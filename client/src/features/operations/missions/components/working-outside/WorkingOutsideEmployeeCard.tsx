import React from "react";
import { LeaveEmployeeDetailsCard } from "@/features/time-attendance/leave/components/form/LeaveEmployeeDetailsCard";
import type { FullEmployee } from "../../hooks/useCreateWorkingOutsideForm";

interface WorkingOutsideEmployeeCardProps {
  selectedEmployee: FullEmployee | null;
  supervisorName: string;
  headOfDepartmentName: string;
  showSalary: boolean;
  onToggleSalary: () => void;
}

export const WorkingOutsideEmployeeCard: React.FC<WorkingOutsideEmployeeCardProps> = ({
  selectedEmployee,
  supervisorName,
  headOfDepartmentName,
  showSalary,
  onToggleSalary,
}) => {
  if (!selectedEmployee) return null;

  return (
    <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-2xs">
      <LeaveEmployeeDetailsCard
        employee={selectedEmployee as any}
        supervisorName={supervisorName}
        headOfDepartmentName={headOfDepartmentName}
        showSalary={showSalary}
        onToggleSalary={onToggleSalary}
      />
    </div>
  );
};

