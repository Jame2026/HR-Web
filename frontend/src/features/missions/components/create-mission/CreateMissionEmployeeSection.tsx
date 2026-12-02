import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { LeaveEmployeeDetailsCard } from "@/features/leave-holidays";
import type { FullEmployee } from "@/features/attendance-scheduling";
import { formatEmployeeDesignation } from "@/shared/lib/employeeName";
import { FieldRow, SECTION_CARD, SECTION_TITLE } from "./createFormStyles";

interface CreateMissionEmployeeSectionProps {
  isWorkingOutside?: boolean;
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
  isWorkingOutside = false,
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
  const $ui = useAppUiText();
  return (
    <div className={`${SECTION_CARD} space-y-4`}>
      <h2 className={`${SECTION_TITLE} mb-5`}>{$ui("EMPLOYEE INFO")}</h2>

      {!isSelfMode && (
        <FieldRow label={$ui("Employee Name")} required>
          <div className="relative" ref={empDropdownRef}>
            <div
              onClick={() => {
                if (!shouldLoadEmployees) setShouldLoadEmployees(true);
                setIsEmpDropdownOpen((prev) => !prev);
              }}
              className={`flex h-[36px] w-full items-center justify-between rounded-[6px] border bg-white px-3.5 text-sm text-foreground cursor-pointer transition-all dark:bg-background ${
                isEmpDropdownOpen
                  ? "border-[#0284c7] ring-1 ring-[#0284c7]"
                  : "border-slate-200 hover:border-slate-300 dark:border-border"
              }`}
            >
              <span className={selectedEmpName ? "font-medium" : "text-muted-foreground"}>
                {selectedEmpName || $ui("Select employee...")}
              </span>

              <div className="flex items-center gap-1.5 text-muted-foreground">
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
              <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-border rounded-lg shadow-xl z-50 overflow-hidden text-xs animate-in fade-in-50">
                <div className="p-2 border-b border-border">
                  <div className="relative">
                    <i className="ri-search-line absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
                    <input
                      type="text"
                      placeholder={$ui("Search employee by name, code or department...")}
                      value={empSearch}
                      onChange={(e) => setEmpSearch(e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                      className="w-full pl-8 pr-3 py-1.5 bg-muted border border-border rounded text-xs text-foreground focus:outline-none focus:border-sky-500"
                      autoFocus
                    />
                  </div>
                </div>

                <div className="max-h-60 overflow-y-auto divide-y divide-border">
                  {loadingEmployees ? (
                    <div className="p-4 text-center text-muted-foreground">{$ui("Loading directory...")}</div>
                  ) : filteredDropdownEmployees.length === 0 ? (
                    <div className="p-4 text-center text-muted-foreground">{$ui("No matching employees")}</div>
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
                              : "hover:bg-accent text-foreground"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {emp.avatar_url ? (
                              <img
                                src={emp.avatar_url}
                                alt={name}
                                className="w-6 h-6 rounded-full object-cover shrink-0 border border-border shadow-2xs"
                              />
                            ) : (
                              <div className="w-6 h-6 rounded-full bg-muted text-foreground font-bold flex items-center justify-center text-[10px] shrink-0 border border-border shadow-2xs">
                                {$ui(name.slice(0, 2).toUpperCase())}
                              </div>
                            )}
                            <div className="truncate">
                              <span className="font-semibold block truncate">{name}</span>
                              <span className="text-[10px] text-muted-foreground font-mono">{$ui("ID:")}{emp.employee_code || emp.biometric_user_id || "—"} • {emp.department || $ui("No Dept")} • {formatEmployeeDesignation(emp, $ui("Employee"))}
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
        </FieldRow>
      )}

      {selectedEmployee && (
        <div className="border border-border rounded-xl overflow-hidden shadow-2xs">
          <LeaveEmployeeDetailsCard
            selectedEmployee={selectedEmployee as any}
            supervisorName={supervisorName}
            headOfDepartmentName={headOfDepartmentName}
          />
        </div>
      )}
    </div>
  );
};

