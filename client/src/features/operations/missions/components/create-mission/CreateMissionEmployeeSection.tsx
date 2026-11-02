import React from "react";
import { LeaveEmployeeDetailsCard } from "@/features/time-attendance/leave/components/form/LeaveEmployeeDetailsCard";
import type { FullEmployee } from "@/features/time-attendance/attendance/components/schedule-matrix/CellLeaveEmployeeCard";

interface CreateMissionEmployeeSectionProps {
  isSelfMode: boolean;
  selectedEmpId: string;
  setSelectedEmpId: (id: string) => void;
  selectedEmpName: string;
  isEmpDropdownOpen: boolean;
  setIsEmpDropdownOpen: React.Dispatch<React.SetStateAction<boolean>>;
  empDropdownRef: React.RefObject<HTMLDivElement>;
  empSearch: string;
  setEmpSearch: (val: string) => void;
  filteredDropdownEmployees: FullEmployee[];
  loadingEmployees: boolean;
  shouldLoadEmployees: boolean;
  setShouldLoadEmployees: (val: boolean) => void;
  selectedEmployee: FullEmployee | null;
  supervisorName: string;
  headOfDepartmentName: string;
  showSalary: boolean;
  setShowSalary: React.Dispatch<React.SetStateAction<boolean>>;
}

export const CreateMissionEmployeeSection: React.FC<CreateMissionEmployeeSectionProps> = ({
  isSelfMode,
  selectedEmpId,
  setSelectedEmpId,
  selectedEmpName,
  isEmpDropdownOpen,
  setIsEmpDropdownOpen,
  empDropdownRef,
  empSearch,
  setEmpSearch,
  filteredDropdownEmployees,
  loadingEmployees,
  shouldLoadEmployees,
  setShouldLoadEmployees,
  selectedEmployee,
  supervisorName,
  headOfDepartmentName,
  showSalary,
  setShowSalary,
}) => {
  return (
    <div className="space-y-4">
      <h2 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">
        EMPLOYEE INFO
      </h2>

      {!isSelfMode && (
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
          <label className="sm:col-span-2 sm:text-right font-medium text-slate-700 dark:text-slate-300 text-xs">
            Employee Name <span className="text-rose-500">*</span>
          </label>

          <div className="sm:col-span-10 relative" ref={empDropdownRef}>
            <div
              onClick={() => {
                if (!shouldLoadEmployees) setShouldLoadEmployees(true);
                setIsEmpDropdownOpen((prev) => !prev);
              }}
              className="w-full flex items-center justify-between px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-xs text-slate-800 dark:text-slate-100 cursor-pointer hover:border-slate-400 focus-within:border-sky-500 transition-colors shadow-2xs"
            >
              <span className={selectedEmpName ? "font-medium" : "text-slate-400"}>
                {selectedEmpName || "Select employee..."}
              </span>

              <div className="flex items-center gap-1.5 text-slate-400">
                {selectedEmpId && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedEmpId("");
                      setEmpSearch("");
                    }}
                    className="hover:text-rose-500 p-0.5"
                  >
                    <i className="ri-close-line text-sm" />
                  </button>
                )}
                <i
                  className={`ri-arrow-down-s-line text-sm transition-transform duration-150 ${
                    isEmpDropdownOpen ? "rotate-180" : ""
                  }`}
                />
              </div>
            </div>

            {isEmpDropdownOpen && (
              <div className="absolute left-0 right-0 top-full mt-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl z-50 overflow-hidden text-xs animate-in fade-in-50">
                <div className="p-2 border-b border-slate-100 dark:border-slate-700">
                  <div className="relative">
                    <i className="ri-search-line absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
                    <input
                      type="text"
                      placeholder="Search employee by name, code or department..."
                      value={empSearch}
                      onChange={(e) => setEmpSearch(e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                      className="w-full pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                      autoFocus
                    />
                  </div>
                </div>

                <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {loadingEmployees ? (
                    <div className="p-4 text-center text-slate-400">Loading directory...</div>
                  ) : filteredDropdownEmployees.length === 0 ? (
                    <div className="p-4 text-center text-slate-400">No matching employees</div>
                  ) : (
                    filteredDropdownEmployees.map((emp) => {
                      const name = (
                        emp.display_name?.trim() ||
                        emp.full_name?.trim() ||
                        `${emp.last_name || ""} ${emp.first_name || ""}`
                      ).trim();
                      const isSelected = emp.id === selectedEmpId;
                      return (
                        <div
                          key={emp.id}
                          onClick={() => {
                            setSelectedEmpId(emp.id);
                            setIsEmpDropdownOpen(false);
                            setEmpSearch("");
                          }}
                          className={`px-3 py-2 flex items-center justify-between cursor-pointer transition-colors ${
                            isSelected
                              ? "bg-sky-50 dark:bg-sky-950/40 text-[#0284c7]"
                              : "hover:bg-slate-50 dark:hover:bg-slate-700/50 text-slate-700 dark:text-slate-200"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {emp.avatar_url ? (
                              <img
                                src={emp.avatar_url}
                                alt={name}
                                className="w-6 h-6 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700 shadow-2xs"
                              />
                            ) : (
                              <div className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-bold flex items-center justify-center text-[10px] shrink-0 border border-slate-200 dark:border-slate-700 shadow-2xs">
                                {name.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div className="truncate">
                              <span className="font-semibold block truncate">{name}</span>
                              <span className="text-[10px] text-slate-400 font-mono">
                                ID: {emp.employee_code || emp.biometric_user_id || "—"} • {emp.department || "No Dept"}
                              </span>
                            </div>
                          </div>
                          {isSelected && <i className="ri-check-line text-sm text-[#0284c7]" />}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {selectedEmployee && (
        <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-2xs">
          <LeaveEmployeeDetailsCard
            employee={selectedEmployee as any}
            supervisorName={supervisorName}
            headOfDepartmentName={headOfDepartmentName}
            showSalary={showSalary}
            onToggleSalary={() => setShowSalary((prev) => !prev)}
          />
        </div>
      )}
    </div>
  );
};

