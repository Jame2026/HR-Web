import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { type RefObject } from "react";
import { formatPaddedPin } from "@/lib/biometricUtils";
import { FieldRow } from "./FieldRow";

/** Trimmed copy of the Leave module helpers so Change Status matches its picker exactly. */
function employeeName(emp?: {
  first_name?: string | null;
  last_name?: string | null;
  display_name?: string | null;
  full_name?: string | null;
} | null): string {
  if (!emp) return "";
  return (
    emp.display_name?.trim() ||
    emp.full_name?.trim() ||
    `${emp.last_name || ""} ${emp.first_name || ""}`.trim()
  );
}

function employeeInitials(emp?: {
  first_name?: string | null;
  last_name?: string | null;
  display_name?: string | null;
  full_name?: string | null;
} | null): string {
  const name = employeeName(emp);
  if (!name) return "E";
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  return (name[0] || "E").toUpperCase();
}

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

      <FieldRow label={$ui("Employee Name")} required>
        <div className="relative" ref={empDropdownRef}>
          <div
            className={`flex h-[36px] w-full items-center rounded-[6px] border bg-white transition-all dark:bg-background ${
              isEmpDropdownOpen
                ? "border-[#0284c7] ring-1 ring-[#0284c7]"
                : "border-slate-200 hover:border-slate-300 dark:border-border"
            }`}
          >
            <input
              type="text"
              value={empSearchQuery}
              onChange={(e) => {
                setEmpSearchQuery(e.target.value);
                setIsEmpDropdownOpen(true);
              }}
              onFocus={() => setIsEmpDropdownOpen(true)}
              placeholder={$ui("Search...")}
              className="h-full w-full cursor-text bg-transparent px-3.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setIsEmpDropdownOpen(!isEmpDropdownOpen)}
              className="cursor-pointer px-2 py-1 text-muted-foreground transition-colors hover:text-foreground dark:hover:text-slate-200 flex items-center"
              title={$ui("Toggle list")}
            >
              <i className={`ri-arrow-${isEmpDropdownOpen ? "up" : "down"}-s-fill text-xs`} />
            </button>
          </div>

          {isEmpDropdownOpen && (
            <div className="absolute left-0 right-0 z-40 mt-1 max-h-72 overflow-y-auto rounded-lg border border-border bg-white p-1.5 shadow-xl animate-in fade-in-50 duration-100 dark:bg-popover">
              <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                {filteredEmployees.length}{" "}{$ui("employee")}{filteredEmployees.length === 1 ? "" : "s"}
              </div>

              {filteredEmployees.length === 0 ? (
                <div className="py-4 text-center text-xs text-muted-foreground">
                  {$ui("No employees found matching \"")}{empSearchQuery}&quot;
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {filteredEmployees.map((emp) => {
                    const paddedPin = formatPaddedPin(emp.biometric_user_id);
                    const isSelected = emp.id === selectedEmpId;
                    return (
                      <div
                        key={emp.id}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          // The parent stores the selected employee's formatted name in the same
                          // field, mirroring the Leave picker's collapsed state.
                          onSelectEmployee(emp);
                          setIsEmpDropdownOpen(false);
                        }}
                        className={`flex cursor-pointer items-center justify-between rounded p-2 text-xs transition-colors ${
                          isSelected
                            ? "bg-blue-50 font-bold text-[#0284c7] dark:bg-blue-950/60"
                            : "text-foreground hover:bg-accent"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          {emp.avatar_url ? (
                            <img src={emp.avatar_url} alt="" className="h-6 w-6 shrink-0 rounded-full border border-border object-cover" />
                          ) : (
                            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-[9px] font-bold text-foreground">
                              {employeeInitials(emp)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <span className="mr-2 truncate text-xs font-semibold text-foreground">
                              {employeeName(emp)}
                            </span>
                            <span className="text-[10px] text-muted-foreground">
                              {emp.role || emp.department || $ui("Staff")}
                            </span>
                          </div>
                        </div>

                        <div className="ml-2 flex shrink-0 items-center gap-1.5">
                          {paddedPin && (
                            <span className="font-mono text-[10px] text-muted-foreground">{$ui("PIN:")}{paddedPin}</span>
                          )}
                          {isSelected && <i className="ri-check-line font-bold text-[#0284c7]" />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </FieldRow>
    </div>
  );
};
