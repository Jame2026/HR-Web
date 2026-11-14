import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState } from "react";
import type { Employee } from "../../types";
import { formatPaddedPin } from "@/lib/biometricUtils";
import { getLeaveEmployeeName, getLeaveEmployeeInitials } from "../../utils/leaveDisplayUtils";

interface Props {
  selectedEmployee: Employee | null;
  isEmployeeSelectorEditable: boolean;
  isEmpDropdownOpen: boolean;
  setIsEmpDropdownOpen: React.Dispatch<React.SetStateAction<boolean>>;
  empDropdownRef: React.RefObject<HTMLDivElement | null>;
  employeeSearch: string;
  setEmployeeSearch: (val: string) => void;
  filteredEmployees: Employee[];
  activeEmpId: string;
  onSelectEmployee: (empId: string) => void;
}

export function LeaveEmployeeAutocomplete({
  selectedEmployee,
  isEmployeeSelectorEditable,
  isEmpDropdownOpen,
  setIsEmpDropdownOpen,
  empDropdownRef,
  employeeSearch,
  setEmployeeSearch,
  filteredEmployees,
  activeEmpId,
  onSelectEmployee,
}: Props) {
  const $ui = useAppUiText();
  const [isFocused, setIsFocused] = useState(false);
  const empName = selectedEmployee ? getLeaveEmployeeName(selectedEmployee) : "Select Employee";

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-6">
      <label className="sm:w-36 md:w-44 text-left sm:text-right text-xs font-medium text-foreground shrink-0">{$ui("Employee Name")}<span className="text-rose-500">*</span>
      </label>

      <div className="w-full max-w-md relative" ref={empDropdownRef}>
        <div
          className={`w-full flex items-center bg-white border rounded transition-all shadow-2xs ${
            isFocused || isEmpDropdownOpen
              ? "border-[#0284c7] ring-1 ring-[#0284c7]"
              : "border-input hover:border-slate-400"
          }`}
        >
          <input
            type="text"
            readOnly={!isEmployeeSelectorEditable}
            value={isEmpDropdownOpen || isFocused ? employeeSearch : selectedEmployee ? getLeaveEmployeeName(selectedEmployee) : ""}
            placeholder={isEmployeeSelectorEditable ? $ui("Search...") : empName}
            onChange={(e) => {
              if (isEmployeeSelectorEditable) {
                setEmployeeSearch(e.target.value);
                if (!isEmpDropdownOpen) setIsEmpDropdownOpen(true);
              }
            }}
            onFocus={() => {
              setIsFocused(true);
              if (isEmployeeSelectorEditable) setIsEmpDropdownOpen(true);
            }}
            onBlur={() => setIsFocused(false)}
            className={`w-full py-1.5 px-3 text-xs text-foreground placeholder:text-muted-foreground bg-transparent focus:outline-none ${
              isEmployeeSelectorEditable ? "cursor-text" : "cursor-default"
            }`}
          />

          {selectedEmployee && isEmployeeSelectorEditable && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectEmployee("");
                setEmployeeSearch("");
                setIsEmpDropdownOpen(true);
              }}
              className="p-1 text-muted-foreground hover:text-foreground dark:hover:text-slate-200 rounded transition-colors cursor-pointer"
              title={$ui("Clear employee")}
            >
              <i className="ri-close-line text-sm font-bold" />
            </button>
          )}

          {isEmployeeSelectorEditable && (
            <button
              type="button"
              onClick={() => setIsEmpDropdownOpen((p) => !p)}
              className="px-2 py-1 text-muted-foreground hover:text-foreground dark:hover:text-slate-200 transition-colors flex items-center cursor-pointer"
              title={$ui("Toggle list")}
            >
              <i className={`ri-arrow-${isEmpDropdownOpen ? "up" : "down"}-s-fill text-xs`} />
            </button>
          )}
        </div>

        {isEmpDropdownOpen && isEmployeeSelectorEditable && (
          <div className="absolute z-40 left-0 right-0 mt-1 bg-white border border-border rounded-lg shadow-xl p-1.5 max-h-72 overflow-y-auto animate-in fade-in-50 duration-100">
            <div className="px-2 py-1 text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
              {filteredEmployees.length}{" "}{$ui("employee")}{filteredEmployees.length === 1 ? "" : "s"}
            </div>

            {filteredEmployees.length === 0 ? (
              <div className="py-4 text-center text-xs text-muted-foreground">{$ui("No employees found matching \"")}{employeeSearch}&quot;
              </div>
            ) : (
              <div className="divide-y divide-border">
                {filteredEmployees.map((emp) => {
                  const paddedPin = formatPaddedPin(emp.biometric_user_id);
                  const isSelected = emp.id === activeEmpId;
                  return (
                    <div
                      key={emp.id}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        onSelectEmployee(emp.id);
                        setIsEmpDropdownOpen(false);
                        setEmployeeSearch("");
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
                          <span className="text-[10px] text-muted-foreground">{emp.role || emp.department || $ui("Staff")}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 ml-2">
                        {emp.employee_code && (
                          <span className="text-[10px] font-mono px-1 py-0.5 rounded bg-muted text-foreground">
                            #{emp.employee_code}
                          </span>
                        )}
                        {paddedPin && <span className="text-[10px] font-mono text-muted-foreground">{$ui("PIN:")}{paddedPin}</span>}
                        {isSelected && <i className="ri-check-line text-[#0284c7] font-bold" />}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
