import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useEffect, useRef, useState } from "react";
import { prefetchPreview } from "@/features/system-admin-audit/approval-flows/approvalPreviewCache";
import type { Employee } from "../../types";
import { getLeaveEmployeeName, getLeaveEmployeeInitials } from "../../utils/leaveDisplayUtils";
import { formatEmployeePosition } from "@/shared/lib/employeeName";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";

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
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(hoverTimer.current), []);
  const [isFocused, setIsFocused] = useState(false);
  const [isChanging, setIsChanging] = useState(false);
  const empName = selectedEmployee ? getLeaveEmployeeName(selectedEmployee) : "Select Employee";
  const showMobileChip = Boolean(selectedEmployee) && !isChanging;

  return (
    <>
      {showMobileChip && selectedEmployee && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50/70 p-3 md:hidden dark:bg-slate-800/40">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-white text-base font-bold text-foreground shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {selectedEmployee.avatar_url ? (
                <img
                  src={selectedEmployee.avatar_url}
                  alt={empName}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span aria-hidden="true">{getLeaveEmployeeInitials(selectedEmployee)}</span>
              )}
            </div>
            <span className="truncate text-base font-bold tracking-tight text-foreground dark:text-slate-100">
              {empName}
            </span>
          </div>
          {isEmployeeSelectorEditable && (
            <button
              type="button"
              onClick={() => {
                setIsChanging(true);
                setIsEmpDropdownOpen(true);
              }}
              className="shrink-0 cursor-pointer text-xs font-semibold text-[#0284c7] dark:text-sky-400"
            >
              {$ui("Change")}
            </button>
          )}
        </div>
      )}

    <FieldRow label={$ui("Employee Name")} required className={showMobileChip ? "hidden md:flex" : ""}>
      <div className="relative" ref={empDropdownRef}>
        <div
          className={`flex h-[36px] w-full items-center rounded-[6px] border bg-white transition-all dark:bg-background ${
            isFocused || isEmpDropdownOpen
              ? "border-[#0284c7] ring-1 ring-[#0284c7]"
              : "border-slate-200 hover:border-slate-300 dark:border-border"
          }`}
        >
          <input
            type="text"
            readOnly={!isEmployeeSelectorEditable}
            value={isEmployeeSelectorEditable && (isEmpDropdownOpen || isFocused) ? employeeSearch : selectedEmployee ? getLeaveEmployeeName(selectedEmployee) : ""}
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
            className={`h-full w-full bg-transparent px-3.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none ${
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
                  const isSelected = emp.id === activeEmpId;
                  return (
                    <div
                      key={emp.id}
                      onMouseEnter={() => {
                        clearTimeout(hoverTimer.current);
                        hoverTimer.current = setTimeout(() => prefetchPreview("leave", emp.id), 150);
                      }}
                      onMouseLeave={() => clearTimeout(hoverTimer.current)}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        onSelectEmployee(emp.id);
                        setIsEmpDropdownOpen(false);
                        setIsChanging(false);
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
                          <span className="text-[10px] text-muted-foreground">
                            {formatEmployeePosition(emp.position || emp.role, emp.employee_level) || emp.department || $ui("Staff")}
                          </span>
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
      </div>
    </FieldRow>
    </>
  );
}
