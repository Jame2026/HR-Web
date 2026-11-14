import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Employee } from "../../types";
import { initials } from "../../trainingUtils";

interface EnrollLearnerListProps {
  filteredEmployees: Employee[];
  enrollEmployeeIds: string[];
  alreadyEnrolledIds?: Set<string>;
  toggleEmployee: (id: string) => void;
  selectAll: () => void;
  clearAll: () => void;
}

export const EnrollLearnerList = memo(function EnrollLearnerList({
  filteredEmployees,
  enrollEmployeeIds,
  alreadyEnrolledIds = new Set(),
  toggleEmployee,
  selectAll,
  clearAll,
}: EnrollLearnerListProps) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
        <span>{$ui("Available:")}{" "}{filteredEmployees.length}{" "}{$ui("staff")}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={selectAll}
            className="text-primary font-bold hover:underline cursor-pointer"
          >{$ui("Select All Available")}</button>
          <span>{$ui("&middot;")}</span>
          <button
            type="button"
            onClick={clearAll}
            className="text-muted-foreground hover:text-foreground font-semibold cursor-pointer"
          >{$ui("Clear")}</button>
        </div>
      </div>

      <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1 border border-border rounded-2xl p-2 bg-muted">
        {filteredEmployees.length === 0 ? (
          <p className="text-center py-6 text-muted-foreground italic text-xs">{$ui("No employees found for this branch.")}</p>
        ) : (
          filteredEmployees.map((emp) => {
            const isAlreadyEnrolled = alreadyEnrolledIds.has(emp.id);
            const isSelected = enrollEmployeeIds.includes(emp.id);
            const name = `${emp.last_name} ${emp.first_name}`;

            return (
              <div
                key={emp.id}
                onClick={() => !isAlreadyEnrolled && toggleEmployee(emp.id)}
                className={`flex items-center justify-between p-2.5 rounded-xl transition-all text-xs ${
                  isAlreadyEnrolled
                    ? "bg-muted text-muted-foreground cursor-not-allowed border border-dashed border-border"
                    : isSelected
                    ? "bg-blue-50 text-primary font-bold border border-blue-200 shadow-2xs cursor-pointer"
                    : "hover:bg-white text-foreground bg-white/60 border border-border cursor-pointer"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <input
                    type="checkbox"
                    disabled={isAlreadyEnrolled}
                    checked={isSelected || isAlreadyEnrolled}
                    onChange={() => {}}
                    className="w-4 h-4 rounded text-primary focus:ring-0 cursor-pointer disabled:opacity-50 pointer-events-none"
                  />
                  {emp.avatar_url ? (
                    <img src={emp.avatar_url} alt={name} className="w-6 h-6 rounded-full object-cover shrink-0" />
                  ) : (
                    <div className="w-6 h-6 rounded-full bg-primary/15 text-primary text-[10px] font-extrabold flex items-center justify-center shrink-0">
                      {$ui(initials(name))}
                    </div>
                  )}
                  <div className="truncate">
                    <span className="font-semibold text-foreground">{name}</span>
                    <span className="text-[11px] text-muted-foreground ml-1.5 font-normal">
                      ({emp.department || $ui("Staff")})
                    </span>
                  </div>
                </div>

                {isAlreadyEnrolled ? (
                  <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded-md font-bold text-[10px] flex items-center gap-1 shrink-0">
                    <i className="ri-checkbox-circle-fill text-xs" />{$ui("Enrolled")}</span>
                ) : isSelected ? (
                  <i className="ri-check-line text-primary font-bold text-base shrink-0" />
                ) : null}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
});
