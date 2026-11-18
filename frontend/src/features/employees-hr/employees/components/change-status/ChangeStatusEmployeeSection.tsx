import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { type RefObject } from "react";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { FieldRow } from "./FieldRow";

interface Props {
  empSearchQuery: string;
  setEmpSearchQuery: (q: string) => void;
  isEmpDropdownOpen: boolean;
  setIsEmpDropdownOpen: (open: boolean) => void;
  empDropdownRef: RefObject<HTMLDivElement | null>;
  filteredEmployees: any[];
  selectedEmpId: string;
  onSelectEmployee: (emp: any) => void;
}

export const ChangeStatusEmployeeSection: React.FC<Props> = ({
  empSearchQuery,
  setEmpSearchQuery,
  isEmpDropdownOpen,
  setIsEmpDropdownOpen,
  empDropdownRef,
  filteredEmployees,
  selectedEmpId,
  onSelectEmployee,
}) => {
  const $ui = useAppUiText();
  return (
    <div className="bg-white dark:bg-card rounded-2xl border border-slate-200/80 dark:border-border p-6 shadow-xs">
      <h3 className="text-sm font-bold text-[#0284c7] uppercase tracking-wider mb-5">{$ui("EMPLOYEE INFO")}</h3>

      <FieldRow label={$ui("Employee")} required>
        <div className="relative" ref={empDropdownRef}>
          <div className="relative flex items-center">
            <input
              type="text"
              value={empSearchQuery}
              onChange={(e) => {
                setEmpSearchQuery(e.target.value);
                setIsEmpDropdownOpen(true);
              }}
              onFocus={() => setIsEmpDropdownOpen(true)}
              placeholder={$ui("Search...")}
              className="w-full !pl-10 pr-10 h-[36px] border border-slate-200 dark:border-border rounded-[6px] bg-white dark:bg-background text-foreground text-sm focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7]"
            />
            <i className="ri-search-line absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm pointer-events-none" />
            <i className="ri-arrow-down-s-line absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none text-base" />
          </div>

          {isEmpDropdownOpen && (
            <div className="absolute left-0 right-0 top-full mt-1 bg-white dark:bg-popover border border-border rounded-xl shadow-xl max-h-60 overflow-y-auto z-30 py-1">
              {filteredEmployees.length === 0 ? (
                <div className="px-3 py-3 text-center text-muted-foreground text-xs">
                  {$ui("No employees found matching \"")}{empSearchQuery}"
                </div>
              ) : (
                filteredEmployees.map((emp) => {
                  const isSelected = emp.id === selectedEmpId;
                  return (
                    <button
                      key={emp.id}
                      type="button"
                      onClick={() => onSelectEmployee(emp)}
                      className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between hover:bg-accent cursor-pointer ${
                        isSelected ? "bg-sky-50 dark:bg-sky-950/40" : ""
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center font-bold text-[11px] text-foreground uppercase">
                          {emp.last_name?.[0] || emp.first_name?.[0] || "?"}
                        </div>
                        <div>
                          <div className="font-medium text-foreground text-xs">
                            {$ui(formatKhmerFullName(emp))}
                          </div>
                          <div className="text-[10px] text-muted-foreground">
                            {emp.branches?.name || emp.bu_full_name || emp.company || emp.code_bu || $ui("HQ")} · {emp.department || $ui("General")} · {emp.role || emp.position || $ui("Staff")}
                          </div>
                        </div>
                      </div>
                      {isSelected && <i className="ri-check-line text-sky-600 text-base" />}
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
      </FieldRow>
    </div>
  );
};
