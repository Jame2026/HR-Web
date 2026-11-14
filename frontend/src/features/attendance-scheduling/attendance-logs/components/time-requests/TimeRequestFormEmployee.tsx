import type { Dispatch, RefObject, SetStateAction } from "react";
import type { Employee } from "../../types";
import { LeaveEmployeeDetailsCard } from "@/features/leave-holidays";

interface Props {
  formId: string; isSelfRequest: boolean; selectedEmployee: Employee | null;
  setChosenEmployeeId: Dispatch<SetStateAction<string>>; employeeSearchQuery: string;
  setEmployeeSearchQuery: Dispatch<SetStateAction<string>>; isEmployeeDropdownOpen: boolean;
  setIsEmployeeDropdownOpen: Dispatch<SetStateAction<boolean>>; dropdownRef: RefObject<HTMLDivElement | null>;
  filteredEmployees: Employee[]; highlightedIndex: number; setHighlightedIndex: Dispatch<SetStateAction<number>>;
  activeEmployee: Employee | null; supervisorDisplayName?: string; headOfDepartmentDisplayName?: string;
}

export function TimeRequestFormEmployee({ formId, isSelfRequest, selectedEmployee, setChosenEmployeeId, employeeSearchQuery, setEmployeeSearchQuery, isEmployeeDropdownOpen, setIsEmployeeDropdownOpen, dropdownRef, filteredEmployees, highlightedIndex, setHighlightedIndex, activeEmployee, supervisorDisplayName, headOfDepartmentDisplayName }: Readonly<Props>) {
  return (
          <div>
            <h2 className="text-sm font-bold text-[#0077b6] dark:text-sky-400 uppercase tracking-wider mb-4">
              EMPLOYEE INFO
            </h2>

            {!isSelfRequest && <div className="max-w-2xl">
              <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-3">
                <label htmlFor={`${formId}-employee`} className="text-xs font-semibold text-gray-700 dark:text-slate-300">
                  Employee Name <span className="text-rose-500 font-bold">*</span>
                </label>

                {/* Combobox with Corarl HR Screenshot 1 Styling */}
                <div className="sm:col-span-3 relative" ref={dropdownRef}>
                  {selectedEmployee ? (
                    // Selected state: Shows name with blue 'x' and down caret (Screenshot 2)
                    <div className="flex items-center justify-between w-full px-3.5 py-2 bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-lg text-xs font-medium text-gray-800 dark:text-slate-100 shadow-2xs">
                      <span className="font-semibold text-gray-900 dark:text-slate-100">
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
                          title="Clear and reselect"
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
                        placeholder="Search..."
                        className="w-full pl-3 pr-8 py-2 bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-lg text-xs text-gray-800 dark:text-slate-100 placeholder:text-gray-400 focus:outline-none focus:border-[#0077b6]"
                      />
                      <i className="ri-arrow-down-s-line absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                    </div>
                  )}

                  {/* Dropdown Menu - Corarl HR Screenshot 1 */}
                  {isEmployeeDropdownOpen && !selectedEmployee && (
                    <div className="absolute left-0 right-0 top-full mt-1 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-lg shadow-xl max-h-60 overflow-y-auto z-50">
                      {filteredEmployees.length === 0 ? (
                        <div className="px-4 py-3 text-xs text-gray-400">No employees found.</div>
                      ) : (
                        filteredEmployees.map((emp, i) => {
                          const isHighlighted = i === highlightedIndex;
                          const code = emp.employee_code || "Code N/A";
                          const designation = emp.role || (emp as any).position || "Staff";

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
                                  : "hover:bg-slate-50 dark:hover:bg-slate-800 text-gray-800 dark:text-slate-200"
                              }`}
                            >
                              <span className={`block text-xs font-bold leading-tight ${isHighlighted ? "text-white" : "text-gray-900 dark:text-slate-100"}`}>
                                {emp.first_name} {emp.last_name}
                              </span>
                              <span className={`block text-[11px] mt-0.5 leading-tight ${isHighlighted ? "text-white/80" : "text-gray-400 dark:text-slate-500"}`}>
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
              <output className="block rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 p-4 text-sm text-gray-600 dark:text-slate-300">
                No employee profile is linked to your account. Please contact HR to link your profile before creating a Time Request.
              </output>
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
