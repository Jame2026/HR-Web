import { memo } from "react";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { Employee } from "../../types";
import { monthsBetween } from "../../dateUtils";
import { ProfilePersonalInfoSection } from "./detail/ProfilePersonalInfoSection";
import { ProfileAddressContactSection } from "./detail/ProfileAddressContactSection";
import { LeaveBalanceCard } from "./LeaveBalanceCard";

interface EmployeeProfileTabProps {
  employee: Employee;
  onEdit?: () => void;
  showLeaveBalance?: boolean;
}

export const EmployeeProfileTab = memo(function EmployeeProfileTab({
  employee,
  onEdit,
  showLeaveBalance = false,
}: EmployeeProfileTabProps) {
  const $ui = useAppUiText();
  const months = monthsBetween(employee.join_date);

  let tenure = $ui("Not added");
  if (months !== null) {
    const years = Math.floor(months / 12);
    const rest = months % 12;
    tenure = [
      years === 1 ? $ui("1 year") : $ui("{{value0}} years", { value0: years }),
      rest === 1 ? $ui("1 month") : $ui("{{value0}} months", { value0: rest }),
    ].join(", ");
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <ProfilePersonalInfoSection employee={employee} onEdit={onEdit} />
        <ProfileAddressContactSection employee={employee} onEdit={onEdit} />
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-5">
          <span className="text-[13px] text-muted-foreground">{$ui("Tenure")}</span>
          <span className="text-base font-semibold text-foreground">{tenure}</span>
        </div>
        {showLeaveBalance && <LeaveBalanceCard employee={employee} />}
      </div>
    </div>
  );
});
