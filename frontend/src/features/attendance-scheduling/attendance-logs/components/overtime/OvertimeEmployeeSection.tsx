import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Employee } from "../../types";
import { formatBiometricId } from "@/lib/biometricUtils";
import { getAttendanceEmployeeName, getAttendanceEmployeeInitials } from "../../utils/employeeNameUtils";

interface OvertimeEmployeeSectionProps {
  isEmployeeFixed: boolean;
  selectedEmployee: Employee | null;
  isEmployeeDropdownOpen: boolean;
  setIsEmployeeDropdownOpen: React.Dispatch<React.SetStateAction<boolean>>;
  employeeDropdownRef: React.RefObject<HTMLDivElement | null>;
  employeeSearchQuery: string;
  setEmployeeSearchQuery: (query: string) => void;
  filteredEmployees: Employee[];
  handleSelectEmployee: (id: string) => void;
}

export const OvertimeEmployeeSection = memo(function OvertimeEmployeeSection({
  isEmployeeFixed,
  selectedEmployee,
  isEmployeeDropdownOpen,
  setIsEmployeeDropdownOpen,
  employeeDropdownRef,
  employeeSearchQuery,
  setEmployeeSearchQuery,
  filteredEmployees,
  handleSelectEmployee,
}: OvertimeEmployeeSectionProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white rounded-2xl p-5 sm:p-6 border border-border shadow-2xs">
      <div className="flex items-center gap-2 mb-4 pb-2.5 border-b border-border">
        <span className="w-6 h-6 rounded-lg bg-primary/10 text-primary dark:text-sky-400 flex items-center justify-center text-xs">
          <i className="ri-user-line font-bold" />
        </span>
        <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">{$ui("Employee Information")}</h3>
      </div>

      <div>
        <div className="block text-xs font-bold text-foreground mb-1.5">{$ui("Employee")}<span className="text-rose-500">*</span>
        </div>

        {isEmployeeFixed && selectedEmployee ? (
          <div className="w-full px-4 py-3 bg-muted border border-border rounded-xl text-xs font-semibold text-foreground flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold text-xs">
                {$ui(getAttendanceEmployeeInitials(selectedEmployee))}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-bold text-foreground">
                    {$ui(getAttendanceEmployeeName(selectedEmployee))}
                  </p>
                  {selectedEmployee.biometric_user_id && (
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-primary/10 text-primary dark:bg-sky-950 dark:text-sky-300 border border-primary/20 shrink-0"
                      title={$ui("BU Biometric ID: {{value0}}", { value0: (selectedEmployee.biometric_user_id) })}
                    >
                      <i className="ri-fingerprint-line text-[10px]" />
                      {$ui(formatBiometricId(selectedEmployee.biometric_user_id, selectedEmployee.branches?.name))}
                    </span>
                  )}
                </div>
                <p className="text-[11px] font-normal text-muted-foreground mt-0.5">
                  {selectedEmployee.department || $ui("Staff")} {selectedEmployee.branches?.name ? $ui("• {{value0}}", { value0: (selectedEmployee.branches.name) }) : ""}
                </p>
              </div>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-sky-100 dark:bg-sky-950 text-primary dark:text-sky-300">{$ui("Assigned")}</span>
          </div>
        ) : (
          <div className="w-full relative" ref={employeeDropdownRef}>
            <button
              type="button"
              aria-label={selectedEmployee ? $ui("Employee: {{value0}}", { value0: (getAttendanceEmployeeName(selectedEmployee)) }) : $ui("Select employee")}
              aria-expanded={isEmployeeDropdownOpen}
              onClick={() => setIsEmployeeDropdownOpen((p) => !p)}
              className="w-full px-4 py-2.5 bg-muted hover:bg-white dark:hover:bg-slate-700 border border-border rounded-xl text-xs text-left font-medium text-foreground focus:outline-none focus:border-primary flex items-center justify-between transition-all cursor-pointer shadow-2xs"
            >
              <div className="flex items-center gap-2 min-w-0 flex-1 mr-2">
                <span className={selectedEmployee ? "font-bold text-foreground truncate" : "text-muted-foreground"}>
                  {selectedEmployee
                    ? $ui("{{value0}} — {{value1}}", { value0: (getAttendanceEmployeeName(selectedEmployee)), value1: (selectedEmployee.role || selectedEmployee.department || "Staff") })
                    : $ui("Search & Select Employee...")}
                </span>
                {selectedEmployee?.biometric_user_id ? (
                  <span
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold bg-primary/10 text-primary dark:bg-sky-950 dark:text-sky-300 border border-primary/20 shrink-0"
                  >
                    <i className="ri-fingerprint-line text-[10px]" />
                    {$ui(formatBiometricId(selectedEmployee.biometric_user_id, selectedEmployee.branches?.name))}
                  </span>
                ) : null}
                {!selectedEmployee?.biometric_user_id && selectedEmployee?.branches?.name && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-primary/10 text-primary dark:bg-sky-950 dark:text-sky-300 hidden sm:inline">
                    {selectedEmployee.branches.name}
                  </span>
                )}
              </div>
              <i className="ri-arrow-down-s-line text-muted-foreground text-sm shrink-0" />
            </button>

            {isEmployeeDropdownOpen && (
              <div className="absolute left-0 right-0 mt-1.5 bg-white border border-border rounded-xl shadow-xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                <div className="p-2 border-b border-border">
                  <div className="relative">
                    <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
                    <input
                      type="text"
                      autoFocus
                      placeholder={$ui("Search by name, ID (e.g. 1, 001), or BU...")}
                      value={employeeSearchQuery}
                      onChange={(e) => setEmployeeSearchQuery(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 bg-muted border border-border rounded-lg text-xs text-foreground focus:outline-none focus:border-primary"
                    />
                  </div>
                </div>

                <div className="max-h-56 overflow-y-auto divide-y divide-gray-50 dark:divide-slate-800">
                  {filteredEmployees.length === 0 ? (
                    <div className="py-4 text-center text-xs text-muted-foreground">{$ui("No employees found")}</div>
                  ) : (
                    filteredEmployees.map((emp) => (
                      <button
                        key={emp.id}
                        type="button"
                        onClick={() => handleSelectEmployee(emp.id)}
                        className="w-full px-3.5 py-2.5 text-left text-xs hover:bg-sky-50/50 dark:hover:bg-slate-800 transition-colors flex items-center justify-between cursor-pointer"
                      >
                        <div className="flex-1 min-w-0 pr-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-bold text-foreground">
                              {$ui(getAttendanceEmployeeName(emp))}
                            </p>
                            {emp.biometric_user_id && (
                              <span
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold bg-primary/10 text-primary dark:bg-sky-950 dark:text-sky-300 border border-primary/20 shrink-0"
                                title={$ui("BU Biometric ID: {{value0}}", { value0: (emp.biometric_user_id) })}
                              >
                                <i className="ri-fingerprint-line text-[10px]" />
                                {$ui(formatBiometricId(emp.biometric_user_id, emp.branches?.name))}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                            <span className="text-[10px] text-muted-foreground">
                              {emp.department || $ui("No Department")} • {emp.role || $ui("Staff")}
                            </span>
                            {emp.branches?.name && !emp.biometric_user_id && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-primary/10 text-primary dark:bg-sky-950/70 dark:text-sky-400">
                                {emp.branches.name}
                              </span>
                            )}
                          </div>
                        </div>
                        {!emp.biometric_user_id && (
                          <span className="text-[10px] font-mono font-bold text-muted-foreground shrink-0 ml-2">
                            {emp.employee_code || emp.id.slice(0, 6)}
                          </span>
                        )}
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
});
