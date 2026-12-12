import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { Dispatch, RefObject, SetStateAction } from "react";
import type { Employee } from "../../types";
import { LeaveEmployeeDetailsCard } from "@/features/leave-holidays";
import { TimeRequestEmployeeSelect } from "./TimeRequestEmployeeSelect";

interface Props {
  formId: string; isSelfRequest: boolean; selectedEmployee: Employee | null;
  setChosenEmployeeId: Dispatch<SetStateAction<string>>; employeeSearchQuery: string;
  setEmployeeSearchQuery: Dispatch<SetStateAction<string>>; isEmployeeDropdownOpen: boolean;
  setIsEmployeeDropdownOpen: Dispatch<SetStateAction<boolean>>; dropdownRef: RefObject<HTMLDivElement | null>;
  filteredEmployees: Employee[]; highlightedIndex: number; setHighlightedIndex: Dispatch<SetStateAction<number>>;
  activeEmployee: Employee | null; supervisorDisplayName?: string; headOfDepartmentDisplayName?: string;
}

/**
 * Show the linked profile or an employee selector according to the form mode.
 */
export function TimeRequestFormEmployee({ formId, isSelfRequest, selectedEmployee, setChosenEmployeeId, employeeSearchQuery, setEmployeeSearchQuery, isEmployeeDropdownOpen, setIsEmployeeDropdownOpen, dropdownRef, filteredEmployees, highlightedIndex, setHighlightedIndex, activeEmployee, supervisorDisplayName, headOfDepartmentDisplayName }: Readonly<Props>) {
  const $ui = useAppUiText();
  return (
          <div>
            <h2 className="text-sm font-bold text-[#0077b6] dark:text-sky-400 uppercase tracking-wider mb-4">{$ui("EMPLOYEE INFO")}</h2>

            {!isSelfRequest && <div className="max-w-2xl">
              <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-3">
                <label htmlFor={`${formId}-employee`} className="text-xs font-semibold text-foreground">{$ui("Employee Name")}<span className="text-rose-500 font-bold">*</span>
                </label>

                <div className="relative sm:col-span-3" ref={dropdownRef}>
                  <TimeRequestEmployeeSelect
                    id={`${formId}-employee`} selected={selectedEmployee} query={employeeSearchQuery}
                    open={isEmployeeDropdownOpen} employees={filteredEmployees} highlighted={highlightedIndex}
                    onHighlight={setHighlightedIndex} onQuery={setEmployeeSearchQuery}
                    onOpen={setIsEmployeeDropdownOpen} onSelect={setChosenEmployeeId}
                  />
                </div>
              </div>
            </div>}

            {isSelfRequest && !selectedEmployee && (
              <output className="block rounded-xl border border-border bg-muted p-4 text-sm text-foreground">{$ui("No employee profile is linked to your account. Please contact HR to link your profile before creating a Time Request.")}</output>
            )}

            {/* Profile Summary Card - matching Leave format */}
            {activeEmployee && (
              <div className="mt-5 animate-in fade-in duration-150">
                <LeaveEmployeeDetailsCard
                  selectedEmployee={activeEmployee as any}
                  supervisorName={supervisorDisplayName}
                  headOfDepartmentName={headOfDepartmentDisplayName}
                />
              </div>
            )}
          </div>

  );
}
