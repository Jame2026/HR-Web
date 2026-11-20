import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useRef, useEffect } from "react";
import type { ExitEmployee, ExitFormState } from "../../types";
import { getLeaveEmployeeInitials, getLeaveEmployeeName } from "@/features/leave-holidays/leave/utils/leaveDisplayUtils";
import { formatEmployeePosition } from "@/shared/lib/employeeName";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";

interface ExitEmployeeSectionProps {
  form: ExitFormState;
  onChange: (field: keyof ExitFormState, value: any) => void;
  results: ExitEmployee[];
  searching: boolean;
  onSearch: (q: string) => void;
  editing: boolean;
  currentEmployeeName?: string;
}

export const ExitEmployeeSection = memo(function ExitEmployeeSection({
  form,
  onChange,
  results,
  searching,
  onSearch,
  editing,
  currentEmployeeName,
}: ExitEmployeeSectionProps) {
  const $ui = useAppUiText();
  const [empQuery, setEmpQuery] = useState(currentEmployeeName || "");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (currentEmployeeName) {
      setEmpQuery(currentEmployeeName);
    }
  }, [currentEmployeeName]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelect = (emp: ExitEmployee) => {
    // Mirrors the Leave picker: the field collapses to the formatted employee name.
    setEmpQuery(getLeaveEmployeeName(emp));
    onChange("employee_id", emp.id);
    if (emp.contract_type && !form.contract_type) {
      onChange("contract_type", emp.contract_type);
    }
    setShowSuggestions(false);
  };

  const clearSelection = () => {
    setEmpQuery("");
    onChange("employee_id", "");
    setShowSuggestions(false);
  };

  return (
    <div className="bg-white dark:bg-card rounded-2xl border border-slate-200/80 dark:border-border p-6 shadow-xs">
      <h3 className="text-sm font-bold text-[#0284c7] uppercase tracking-wider mb-5">{$ui("EMPLOYEE INFO")}</h3>

      <div ref={wrapperRef}>
        <FieldRow label={$ui("Employee Name")} required>
          <div className="relative">
            {editing ? (
              <input
                type="text"
                readOnly
                value={empQuery}
                className="w-full h-[36px] px-3.5 rounded-[6px] bg-muted border border-slate-200 dark:border-border text-sm font-semibold text-foreground cursor-not-allowed"
              />
            ) : (
              <>
                <div
                  className={`flex h-[36px] w-full items-center rounded-[6px] border bg-white transition-all dark:bg-background ${
                    showSuggestions
                      ? "border-[#0284c7] ring-1 ring-[#0284c7]"
                      : "border-slate-200 hover:border-slate-300 dark:border-border"
                  }`}
                >
                  <input
                    type="text"
                    required
                    value={empQuery}
                    placeholder={$ui("Search...")}
                    onFocus={() => {
                      setShowSuggestions(true);
                      onSearch(empQuery);
                    }}
                    onClick={() => {
                      setShowSuggestions(true);
                      onSearch(empQuery);
                    }}
                    onChange={(e) => {
                      setEmpQuery(e.target.value);
                      onChange("employee_id", "");
                      setShowSuggestions(true);
                      onSearch(e.target.value);
                    }}
                    className="h-full min-w-0 flex-1 bg-transparent px-3.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none cursor-text"
                    autoComplete="off"
                  />
                  <div className="flex shrink-0 items-center gap-0.5 pr-2">
                    {form.employee_id && (
                      <button
                        type="button"
                        onClick={clearSelection}
                        aria-label={$ui("Clear employee")}
                        title={$ui("Clear employee")}
                        className="text-muted-foreground hover:text-foreground p-1 cursor-pointer"
                      >
                        <i className="ri-close-line text-sm" />
                      </button>
                    )}
                    {searching ? (
                      <i className="ri-loader-4-line animate-spin text-muted-foreground text-sm" />
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setShowSuggestions((prev) => !prev);
                          onSearch(empQuery);
                        }}
                        aria-label={$ui("Toggle list")}
                        aria-expanded={showSuggestions}
                        className="text-muted-foreground hover:text-foreground p-1 cursor-pointer"
                      >
                        <i className={`ri-arrow-${showSuggestions ? "up" : "down"}-s-fill text-xs`} />
                      </button>
                    )}
                  </div>
                </div>

                {showSuggestions && (
                  <div className="absolute z-40 left-0 right-0 mt-1 bg-white border border-border rounded-lg shadow-xl p-1.5 max-h-72 overflow-y-auto animate-in fade-in-50 duration-100 dark:bg-popover">
                    <div className="px-2 py-1 text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                      {results.length}{" "}{$ui("employee")}{results.length === 1 ? "" : "s"}
                    </div>

                    {results.length === 0 ? (
                      <div className="py-4 text-center text-xs text-muted-foreground">
                        {searching ? $ui("Searching employees...") : <>{$ui("No employees found matching \"")}{empQuery}&quot;</>}
                      </div>
                    ) : (
                      <div className="divide-y divide-border">
                        {results.map((emp) => {
                          const isSelected = emp.id === form.employee_id;
                          return (
                            <div
                              key={emp.id}
                              onMouseDown={(e) => {
                                e.preventDefault();
                                handleSelect(emp);
                              }}
                              className={`p-2 rounded flex items-center justify-between cursor-pointer transition-colors text-xs ${
                                isSelected
                                  ? "bg-blue-50 dark:bg-blue-950/60 text-[#0284c7] font-bold"
                                  : "hover:bg-accent text-foreground"
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                {emp.avatar_url ? (
                                  <img src={emp.avatar_url} alt="" className="w-6 h-6 rounded-full object-cover shrink-0 border border-border" />
                                ) : (
                                  <div className="w-6 h-6 rounded-full bg-muted text-foreground font-bold text-[9px] flex items-center justify-center shrink-0 border border-border">
                                    {getLeaveEmployeeInitials(emp)}
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <span className="font-semibold text-xs text-foreground truncate mr-2">
                                    {getLeaveEmployeeName(emp)}
                                  </span>
                                  <span className="text-[10px] text-muted-foreground">{formatEmployeePosition((emp as any).position || emp.role, (emp as any).employee_level) || emp.department || $ui("Staff")}</span>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0 ml-2">
                                {isSelected && <i className="ri-check-line text-[#0284c7] font-bold" />}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </FieldRow>
      </div>
    </div>
  );
});
