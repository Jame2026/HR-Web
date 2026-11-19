import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useRef, useEffect } from "react";
import type { ExitEmployee, ExitFormState } from "../../types";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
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
    setEmpQuery(formatKhmerFullName(emp));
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
                <div className="relative cursor-pointer">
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
                    className="w-full h-[36px] pl-3.5 pr-16 rounded-[6px] bg-white border border-slate-200 dark:border-border text-sm font-medium text-foreground focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7] cursor-text"
                    autoComplete="off"
                  />
                  <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
                    {form.employee_id && (
                      <button
                        type="button"
                        onClick={clearSelection}
                        aria-label={$ui("Clear selected option")}
                        title={$ui("Clear")}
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
                        aria-label={$ui("Toggle employee list")}
                        aria-expanded={showSuggestions}
                        className="text-muted-foreground hover:text-foreground p-1 cursor-pointer"
                      >
                        <i className="ri-arrow-down-s-line text-sm" />
                      </button>
                    )}
                  </div>
                </div>

                {showSuggestions && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-border rounded-xl shadow-xl z-50 overflow-hidden max-h-52 overflow-y-auto">
                    {results.length > 0 ? (
                      results.map((emp) => {
                        const idLabel = emp.biometric_user_id || emp.employee_code || "";
                        return (
                          <div
                            key={emp.id}
                            onClick={() => handleSelect(emp)}
                            className="flex items-center justify-between px-3.5 py-2 hover:bg-indigo-50/60 cursor-pointer border-b border-border last:border-0 text-xs"
                          >
                            <div>
                              <span className="font-bold text-foreground">
                                {emp.last_name} {emp.first_name}
                              </span>
                              {emp.kh_name && <span className="text-muted-foreground ml-1.5 font-normal">({emp.kh_name})</span>}
                              <p className="text-[11px] text-muted-foreground">
                                {emp.branches?.name ? $ui("{{value0}} ·", { value0: (emp.branches.name) }) : ""}{emp.role || emp.department || $ui("Staff")}
                              </p>
                            </div>
                            {idLabel && (
                              <span className="font-mono text-[10px] font-bold text-primary bg-indigo-50 px-2 py-0.5 rounded">{$ui("ID:")}{$ui(idLabel)}
                              </span>
                            )}
                          </div>
                        );
                      })
                    ) : (
                      <div className="p-3 text-center text-xs text-muted-foreground">
                        {searching ? $ui("Searching employees...") : $ui("No matching active employees found")}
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
