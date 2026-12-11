import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { Dispatch, RefObject, SetStateAction } from "react";
import type { Employee } from "../../types";
import { LeaveEmployeeDetailsCard } from "@/features/leave-holidays";
import { formatEmployeeDesignation } from "@/shared/lib/employeeName";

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

                {/* Combobox with Corarl HR Screenshot 1 Styling */}
                <div className="sm:col-span-3 relative" ref={dropdownRef}>
                  {selectedEmployee ? (
                    // Selected state: Shows name with blue 'x' and down caret (Screenshot 2)
                    <div className="flex items-center justify-between w-full px-3.5 py-2 bg-white border border-input rounded-lg text-xs font-medium text-foreground shadow-2xs">
                      <span className="font-semibold text-foreground">
                        {selectedEmployee.first_name} {selectedEmployee.last_name}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setChosenEmployeeId("");
                            setEmployeeSearchQuery("");
                            setIsEmployeeDropdownOpen(true);
                          }}
                          className="text-[#0077b6] hover:text-[#005a8c] p-0.5 cursor-pointer font-bold"
                          title={$ui("Clear and reselect")}
                        >
                          <i className="ri-close-line text-sm font-bold" />
                        </button>
                        <i className="ri-arrow-down-s-fill text-xs text-[#0077b6]" />
                      </div>
                    </div>
                  ) : (
                    // Searchable input (Screenshot 1)
                    <div className="relative">
                      <input
                        id={`${formId}-employee`}
                        type="text"
                        value={employeeSearchQuery}
                        onChange={(e) => {
                          setEmployeeSearchQuery(e.target.value);
                          setIsEmployeeDropdownOpen(true);
                        }}
                        onFocus={() => setIsEmployeeDropdownOpen(true)}
                        placeholder={$ui("Search...")}
                        className="w-full pl-3 pr-8 py-2 bg-white border border-input rounded-lg text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#0077b6]"
                      />
                      <i className="ri-arrow-down-s-line absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                    </div>
                  )}

                  {/* Dropdown Menu - Corarl HR Screenshot 1 */}
                  {isEmployeeDropdownOpen && !selectedEmployee && (
                    <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-border rounded-lg shadow-xl max-h-60 overflow-y-auto z-50">
                      {filteredEmployees.length === 0 ? (
                        <div className="px-4 py-3 text-xs text-muted-foreground">{$ui("No employees found.")}</div>
                      ) : (
                        filteredEmployees.map((emp, i) => {
                          const isHighlighted = i === highlightedIndex;
                          const code = emp.employee_code || "Code N/A";
                          const designation = formatEmployeeDesignation(emp, "Staff");

                          return (
                            <button
                              type="button"
                              key={emp.id}
                              onMouseEnter={() => setHighlightedIndex(i)}
                              onClick={() => {
                                setChosenEmployeeId(emp.id);
                                setIsEmployeeDropdownOpen(false);
                              }}
                              className={`w-full text-left px-3.5 py-2 cursor-pointer transition-colors border-b border-gray-50 dark:border-slate-800/60 last:border-0 ${
                                isHighlighted
                                  ? "bg-[#0077b6] text-white"
                                  : "hover:bg-accent text-foreground"
                              }`}
                            >
                              <span className={`block text-xs font-bold leading-tight ${isHighlighted ? "text-white" : "text-foreground"}`}>
                                {emp.first_name} {emp.last_name}
                              </span>
                              <span className={`block text-[11px] mt-0.5 leading-tight ${isHighlighted ? "text-white/80" : "text-muted-foreground"}`}>
                                {code} {designation}
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  )}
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
