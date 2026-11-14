import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Employee } from "../../types";
import { getShiftEmployeeName, getShiftEmployeeInitials } from "../../utils";

interface AssignSelectedStaffChipsProps {
  assignEmployeeIds: string[];
  remainingSpots: number;
  employees: Employee[];
  onClearAll: () => void;
  onRemoveId: (id: string) => void;
}

export const AssignSelectedStaffChips = memo(function AssignSelectedStaffChips({
  assignEmployeeIds,
  remainingSpots,
  employees,
  onClearAll,
  onRemoveId,
}: AssignSelectedStaffChipsProps) {
  const $ui = useAppUiText();
  if (assignEmployeeIds.length === 0) return null;

  return (
    <div className="p-3 bg-muted border border-border rounded-2xl space-y-2">
      <div className="flex items-center justify-between text-[11px] font-bold text-foreground">
        <span>{$ui("Selected for Assignment (")}{assignEmployeeIds.length}/{remainingSpots}):</span>
        <button
          type="button"
          onClick={onClearAll}
          className="text-[10px] text-muted-foreground hover:text-rose-600 cursor-pointer font-semibold"
        >{$ui("Clear All")}</button>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {assignEmployeeIds.map((id) => {
          const emp = employees.find((e) => e.id === id);
          if (!emp) return null;
          return (
            <span
              key={id}
              className="inline-flex items-center gap-1.5 pl-1.5 pr-2 py-1 bg-white border border-border rounded-lg text-xs font-semibold text-foreground shadow-2xs"
            >
              <span className="w-4.5 h-4.5 rounded-md bg-primary/10 text-primary text-[9px] font-bold flex items-center justify-center">
                {getShiftEmployeeInitials(emp)}
              </span>
              <span>{getShiftEmployeeName(emp)}</span>
              <button
                type="button"
                onClick={() => onRemoveId(id)}
                className="w-4 h-4 rounded hover:bg-rose-50 text-muted-foreground hover:text-rose-600 flex items-center justify-center cursor-pointer ml-0.5"
              >
                <i className="ri-close-line text-xs" />
              </button>
            </span>
          );
        })}
      </div>
    </div>
  );
});
