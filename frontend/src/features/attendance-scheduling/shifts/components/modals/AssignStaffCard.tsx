import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Employee } from "../../types";
import { getShiftEmployeeName, getShiftEmployeeInitials } from "../../utils";
import { formatEmployeePosition } from "@/shared/lib/employeeName";

interface AssignStaffCardProps {
  emp: Employee;
  isChecked: boolean;
  hasConflict: boolean;
  isSlotDisabled: boolean;
  onToggle: () => void;
}

export const AssignStaffCard = memo(function AssignStaffCard({
  emp,
  isChecked,
  hasConflict,
  isSlotDisabled,
  onToggle,
}: AssignStaffCardProps) {
  const $ui = useAppUiText();
  return (
    <div
      onClick={onToggle}
      className={`p-3 rounded-2xl border transition-all select-none flex items-center justify-between gap-2.5 ${
        isSlotDisabled
          ? "opacity-40 cursor-not-allowed bg-muted border-border"
          : isChecked
            ? "bg-blue-50/80 border-primary shadow-2xs ring-1 ring-primary cursor-pointer"
            : "bg-white border-border hover:border-input hover:shadow-2xs cursor-pointer"
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="w-9 h-9 rounded-xl bg-primary/10 text-primary font-bold text-xs flex items-center justify-center shrink-0 overflow-hidden shadow-2xs">
          {emp.avatar_url ? (
            <img src={emp.avatar_url} alt="" className="w-full h-full object-cover" />
          ) : (
            getShiftEmployeeInitials(emp)
          )}
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-1">
            <p className="text-xs font-bold text-foreground truncate">
              {$ui(getShiftEmployeeName(emp))}
            </p>
            {hasConflict && (
              <span title={$ui("Assigned on this day")} className="px-1 py-0.2 bg-amber-100 text-amber-800 text-[8px] font-bold rounded shrink-0">{$ui("Conflict")}</span>
            )}
          </div>
          <p className="text-[10px] text-muted-foreground truncate">
            {formatEmployeePosition((emp as any).position || emp.role, (emp as any).employee_level) || $ui("Staff")}{" "}{$ui("&middot;")}{" "}{emp.department}
          </p>
        </div>
      </div>

      <div className="shrink-0">
        {isChecked ? (
          <div className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs shadow-2xs">
            <i className="ri-check-line font-bold" />
          </div>
        ) : isSlotDisabled ? (
          <div className="w-6 h-6 rounded-full bg-muted border border-border flex items-center justify-center text-muted-foreground text-[9px] font-bold">
            <i className="ri-lock-line text-xs" />
          </div>
        ) : (
          <div className="w-6 h-6 rounded-full border border-input bg-white hover:border-primary transition-colors" />
        )}
      </div>
    </div>
  );
});
