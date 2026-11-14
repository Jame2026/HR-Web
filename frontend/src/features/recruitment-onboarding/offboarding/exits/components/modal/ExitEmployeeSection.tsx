import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useRef, useEffect } from "react";
import type { ExitEmployee, ExitFormState } from "../../types";
import { formatKhmerFullName } from "@/shared/lib/employeeName";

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
  const [selectedEmp, setSelectedEmp] = useState<ExitEmployee | null>(null);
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
    setSelectedEmp(emp);
    const fullName = formatKhmerFullName(emp);
    setEmpQuery(fullName);
    onChange("employee_id", emp.id);
    if (emp.contract_type && !form.contract_type) {
      onChange("contract_type", emp.contract_type);
    }
    setShowSuggestions(false);
  };

  return (
    <div className="space-y-3">
      <div className="text-xs font-black tracking-wider text-sky-600 uppercase border-b border-border pb-1.5">{$ui("Employee Info")}</div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-2 md:gap-4 items-start" ref={wrapperRef}>
        <label className="text-xs font-bold text-foreground md:pt-2.5">{$ui("Employee Name")}<span className="text-rose-500">*</span>
        </label>

        <div className="md:col-span-3 relative">
          {editing ? (
            <input
              type="text"
              readOnly
              value={empQuery}
              className="w-full px-3.5 py-2.5 rounded-lg bg-muted border border-border text-xs font-semibold text-foreground cursor-not-allowed"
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
                    setSelectedEmp(null);
                    setShowSuggestions(true);
                    onSearch(e.target.value);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-input text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all pr-8 cursor-text"
                  autoComplete="off"
                />
                {searching ? (
                  <i className="ri-loader-4-line animate-spin absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm" />
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setShowSuggestions((prev) => !prev);
                      onSearch(empQuery);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1 cursor-pointer"
                  >
                    <i className="ri-arrow-down-s-line text-sm" />
                  </button>
                )}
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

              {selectedEmp && (
                <div className="mt-2 flex items-center justify-between bg-indigo-50/70 border border-indigo-100 rounded-lg px-3 py-1.5 text-xs text-primary">
                  <span>{$ui("Selected:")}<strong>{selectedEmp.last_name} {selectedEmp.first_name}</strong>
                    {selectedEmp.branches?.name ? $ui("({{value0}})", { value0: (selectedEmp.branches.name) }) : ""}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedEmp(null);
                      setEmpQuery("");
                      onChange("employee_id", "");
                    }}
                    className="text-rose-500 hover:text-rose-700 font-bold ml-2 text-[11px]"
                  >{$ui("Clear")}</button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
});
