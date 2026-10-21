import React, { useState } from "react";
import type { Employee } from "../../types";
import { formatPaddedPin } from "@/lib/biometricUtils";
import { getLeaveEmployeeName, getLeaveEmployeeInitials } from "../../utils/leaveDisplayUtils";

interface LeaveFormEmployeeSectionProps {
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
  supervisorName?: string;
}

function formatDMY(dateStr?: string | null): string {
  if (!dateStr) return "---";
  try {
    const clean = dateStr.includes("T") ? dateStr.split("T")[0] : dateStr;
    const parts = clean.split("-");
    if (parts.length === 3) {
      const [y, m, d] = parts;
      return `${d.padStart(2, "0")}/${m.padStart(2, "0")}/${y}`;
    }
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  } catch {
    return dateStr || "---";
  }
}

export function LeaveFormEmployeeSection({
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
  supervisorName,
}: LeaveFormEmployeeSectionProps) {
  const [isFocused, setIsFocused] = useState(false);

  const empName = selectedEmployee ? getLeaveEmployeeName(selectedEmployee) : "Select Employee";
  const empInitials = selectedEmployee ? getLeaveEmployeeInitials(selectedEmployee) : "EM";
  const empCode =
    selectedEmployee?.employee_code != null && String(selectedEmployee.employee_code).trim() !== ""
      ? String(selectedEmployee.employee_code)
      : selectedEmployee?.biometric_user_id ||
        selectedEmployee?.employee_id ||
        "0";
  const department = selectedEmployee?.department || "---";
  const site =
    selectedEmployee?.site ||
    selectedEmployee?.branches?.location ||
    selectedEmployee?.branches?.name ||
    "Main Office";
  const position = selectedEmployee?.position || selectedEmployee?.role || "---";
  const businessUnit =
    selectedEmployee?.bu_full_name ||
    selectedEmployee?.branches?.name ||
    selectedEmployee?.code_bu ||
    "OPS SOLUTIONS CO., LTD";
  const joiningDate = formatDMY(selectedEmployee?.join_date || selectedEmployee?.start_date);
  const division = selectedEmployee?.division || selectedEmployee?.department || "---";
  const supervisor = supervisorName || (selectedEmployee as any)?.supervisor_name || selectedEmployee?.reports_to || "---";
  const employeeType = (selectedEmployee?.employment_type || "FULL-TIME").toUpperCase();

  const detailFields = [
    // Row 1
    {
      id: "employee-code",
      label: "Employee Code",
      value: empCode,
    },
    {
      id: "department",
      label: "Department",
      value: department,
    },
    {
      id: "site",
      label: "Site",
      value: site,
    },
    // Row 2
    {
      id: "position",
      label: "Position",
      value: position,
    },
    {
      id: "business-unit",
      label: "Business Unit",
      value: businessUnit,
    },
    {
      id: "joining-date",
      label: "Joining Date",
      value: joiningDate,
    },
    // Row 3
    {
      id: "division",
      label: "Division",
      value: division,
    },
    {
      id: "supervisor",
      label: "Supervisor",
      value: supervisor,
    },
    {
      id: "employee-type",
      label: "Employee Type",
      value: employeeType,
    },
  ];

  return (
    <div className="space-y-4 w-full">
      {/* EMPLOYEE INFO Blue Header */}
      <div>
        <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">
          EMPLOYEE INFO
        </h3>
      </div>

      {/* Employee Name Row: Label Left, Input Right */}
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
            {/* Input field */}
            <input
              type="text"
              readOnly={!isEmployeeSelectorEditable}
              value={
                isEmpDropdownOpen || isFocused
                  ? employeeSearch
                  : selectedEmployee
                  ? getLeaveEmployeeName(selectedEmployee)
                  : ""
              }
              placeholder={
                isEmployeeSelectorEditable
                  ? "Search..."
                  : empName
              }
              onChange={(e) => {
                if (isEmployeeSelectorEditable) {
                  setEmployeeSearch(e.target.value);
                  if (!isEmpDropdownOpen) setIsEmpDropdownOpen(true);
                }
              }}
              onFocus={() => {
                setIsFocused(true);
                if (isEmployeeSelectorEditable) {
                  setIsEmpDropdownOpen(true);
                }
              }}
              onBlur={() => {
                setIsFocused(false);
              }}
              className={`w-full py-1.5 px-3 text-xs text-slate-800 dark:text-white placeholder:text-slate-400 bg-transparent focus:outline-none ${
                isEmployeeSelectorEditable ? "cursor-text" : "cursor-default"
              }`}
            />

            {/* Clear Button (x) */}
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

            {/* Dropdown Chevron (v) */}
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

          {/* Autocomplete Dropdown List */}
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
                            <img
                              src={emp.avatar_url}
                              alt=""
                              className="w-6 h-6 rounded-full object-cover shrink-0 border border-slate-200"
                            />
                          ) : (
                            <div className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-[9px] flex items-center justify-center shrink-0 border border-slate-200">
                              {getLeaveEmployeeInitials(emp)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <span className="font-semibold text-xs text-slate-900 dark:text-slate-100 truncate mr-2">
                              {getLeaveEmployeeName(emp)}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {emp.role || emp.department || "Staff"}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 ml-2">
                          {emp.employee_code && (
                            <span className="text-[10px] font-mono px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              #{emp.employee_code}
                            </span>
                          )}
                          {paddedPin && (
                            <span className="text-[10px] font-mono text-slate-400">
                              PIN:{paddedPin}
                            </span>
                          )}
                          {isSelected && (
                            <i className="ri-check-line text-[#0284c7] font-bold" />
                          )}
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

      {/* Employee Details Card Matching Screenshot 1 */}
      {selectedEmployee && (
        <div className="border border-slate-200/90 dark:border-slate-800 rounded bg-white dark:bg-slate-900 p-4 sm:p-6 shadow-2xs">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-8">
            {/* Avatar & Employed Badge */}
            <div className="flex flex-col items-center shrink-0">
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center shadow-xs">
                {selectedEmployee.avatar_url ? (
                  <img
                    src={selectedEmployee.avatar_url}
                    alt={empName}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <span className="text-xl sm:text-2xl font-bold text-slate-700 dark:text-slate-200">
                    {empInitials}
                  </span>
                )}
              </div>
              <span className="mt-2.5 px-3 py-0.5 rounded bg-[#10b981] text-white text-[10px] font-bold tracking-wide shadow-2xs">
                Employed
              </span>
            </div>

            {/* Name & 3-Column Info Details */}
            <div className="flex-1 min-w-0 w-full text-left">
              <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white mb-3">
                {empName}
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-y-3.5 gap-x-8 text-xs">
                {/* Column 1: Employee Code, Position, Division */}
                <div className="space-y-3">
                  <div>
                    <div className="font-semibold text-slate-800 dark:text-slate-200">{empCode}</div>
                    <div className="text-[11px] text-slate-400 font-normal">Employee Code</div>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-800 dark:text-slate-200">{position}</div>
                    <div className="text-[11px] text-slate-400 font-normal">Position</div>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-800 dark:text-slate-200">{division}</div>
                    <div className="text-[11px] text-slate-400 font-normal">Division</div>
                  </div>
                </div>

                {/* Column 2: Department, Business Unit, Supervisor */}
                <div className="space-y-3">
                  <div>
                    <div className="font-semibold text-slate-800 dark:text-slate-200">{department}</div>
                    <div className="text-[11px] text-slate-400 font-normal">Department</div>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-800 dark:text-slate-200">{businessUnit}</div>
                    <div className="text-[11px] text-slate-400 font-normal">Business Unit</div>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-800 dark:text-slate-200">{supervisor}</div>
                    <div className="text-[11px] text-slate-400 font-normal">Supervisor</div>
                  </div>
                </div>

                {/* Column 3: Site, Joining Date, Employee Type */}
                <div className="space-y-3">
                  <div>
                    <div className="font-semibold text-slate-800 dark:text-slate-200">{site}</div>
                    <div className="text-[11px] text-slate-400 font-normal">Site</div>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-800 dark:text-slate-200">{joiningDate}</div>
                    <div className="text-[11px] text-slate-400 font-normal">Joining Date</div>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-800 dark:text-slate-200 uppercase">{employeeType}</div>
                    <div className="text-[11px] text-slate-400 font-normal">Employee Type</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
