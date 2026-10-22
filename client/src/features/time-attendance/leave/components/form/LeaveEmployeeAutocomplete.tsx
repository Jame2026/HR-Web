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
  const [isFocused, setIsFocused] = useState(false);
  const empName = selectedEmployee ? getLeaveEmployeeName(selectedEmployee) : "Select Employee";

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-6">
      <label className="sm:w-36 md:w-44 text-left sm:text-right text-xs font-medium text-slate-700 dark:text-slate-300 shrink-0">
        Employee Name <span className="text-rose-500">*</span>
      </label>

      <div className="w-full max-w-md relative" ref={empDropdownRef}>
        <div
          className={`w-full flex items-center bg-white dark:bg-slate-800 border rounded transition-all shadow-2xs ${
            isFocused || isEmpDropdownOpen
              ? "border-[#0284c7] ring-1 ring-[#0284c7]"
              : "border-slate-300 dark:border-slate-700 hover:border-slate-400"
          }`}
        >
          <input
            type="text"
            readOnly={!isEmployeeSelectorEditable}
            value={isEmpDropdownOpen || isFocused ? employeeSearch : selectedEmployee ? getLeaveEmployeeName(selectedEmployee) : ""}
            placeholder={isEmployeeSelectorEditable ? "Search..." : empName}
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
            className={`w-full py-1.5 px-3 text-xs text-slate-800 dark:text-white placeholder:text-slate-400 bg-transparent focus:outline-none ${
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
              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded transition-colors cursor-pointer"
              title="Clear employee"
            >
              <i className="ri-close-line text-sm font-bold" />
            </button>
          )}

          {isEmployeeSelectorEditable && (
            <button
              type="button"
              onClick={() => setIsEmpDropdownOpen((p) => !p)}
              className="px-2 py-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors flex items-center cursor-pointer"
              title="Toggle list"
            >
              <i className={`ri-arrow-${isEmpDropdownOpen ? "up" : "down"}-s-fill text-xs`} />
            </button>
          )}
        </div>

        {isEmpDropdownOpen && isEmployeeSelectorEditable && (
          <div className="absolute z-40 left-0 right-0 mt-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl p-1.5 max-h-72 overflow-y-auto animate-in fade-in-50 duration-100">
            <div className="px-2 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              {filteredEmployees.length} employee{filteredEmployees.length === 1 ? "" : "s"}
            </div>

            {filteredEmployees.length === 0 ? (
              <div className="py-4 text-center text-xs text-slate-400">
                No employees found matching &quot;{employeeSearch}&quot;
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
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
                          : "hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {emp.avatar_url ? (
                          <img src={emp.avatar_url} alt="" className="w-6 h-6 rounded-full object-cover shrink-0 border border-slate-200" />
                        ) : (
                          <div className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-[9px] flex items-center justify-center shrink-0 border border-slate-200">
                            {getLeaveEmployeeInitials(emp)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <span className="font-semibold text-xs text-slate-900 dark:text-slate-100 truncate mr-2">
                            {getLeaveEmployeeName(emp)}
                          </span>
                          <span className="text-[10px] text-slate-400">{emp.role || emp.department || "Staff"}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 ml-2">
                        {emp.employee_code && (
                          <span className="text-[10px] font-mono px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            #{emp.employee_code}
                          </span>
                        )}
                        {paddedPin && <span className="text-[10px] font-mono text-slate-400">PIN:{paddedPin}</span>}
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
