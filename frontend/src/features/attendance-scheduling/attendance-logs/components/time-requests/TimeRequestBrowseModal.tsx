import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { Dispatch, RefObject, SetStateAction } from "react";
import type { AttendanceRecord, Employee, WorkLocation } from "../../types";
import { FilterFlyoutMenu } from "../filters/FilterFlyoutMenu";
import { TimeRequestBrowseTable } from "./TimeRequestBrowseTable";

interface BrowseFilters { branch: string; workLocation: string; division: string; department: string; role: string; employmentType: string; employeeLevel: string }
interface Props {
  browseModalOpen: boolean; setBrowseModalOpen: Dispatch<SetStateAction<boolean>>;
  browseSearchQuery: string; setBrowseSearchQuery: Dispatch<SetStateAction<string>>;
  browseCurrentDate: string; setBrowseCurrentDate: Dispatch<SetStateAction<string>>; browseDateLabel: string;
  handlePrevDay: () => void; handleNextDay: () => void; datePickerInputRef: RefObject<HTMLInputElement | null>;
  browseFilters: BrowseFilters; setBrowseFilters: Dispatch<SetStateAction<BrowseFilters>>;
  branches: { id: string; name: string }[]; workLocations: WorkLocation[];
  divisions: string[]; departments: string[]; positions: string[]; employeeTypes: string[]; employeeLevels: string[];
  hasActiveBrowseFilters: boolean; employeeAttendanceLogs: AttendanceRecord[]; selectedEmployee: Employee | null;
  browseSelectedIds: Record<string, boolean>; setBrowseSelectedIds: Dispatch<SetStateAction<Record<string, boolean>>>;
  isAllBrowseSelected: boolean; handleToggleSelectAllBrowse: () => void;
  customDateInput: string; setCustomDateInput: Dispatch<SetStateAction<string>>;
  handleAddCustomDate: () => void; handleConfirmBrowseSelection: () => void;
}

/**
 * Browse and select attendance dates or add a manual date to the unsaved form.
 */
export function TimeRequestBrowseModal({ browseModalOpen, setBrowseModalOpen, browseSearchQuery, setBrowseSearchQuery, browseCurrentDate, setBrowseCurrentDate, browseDateLabel, handlePrevDay, handleNextDay, datePickerInputRef, browseFilters, setBrowseFilters, branches, workLocations, divisions, departments, positions, employeeTypes, employeeLevels, hasActiveBrowseFilters, employeeAttendanceLogs, selectedEmployee, browseSelectedIds, setBrowseSelectedIds, isAllBrowseSelected, handleToggleSelectAllBrowse, customDateInput, setCustomDateInput, handleAddCustomDate, handleConfirmBrowseSelection }: Readonly<Props>) {
  const $ui = useAppUiText();
  return (
    <>
      {/* BROWSE ATTENDANCE LOG MODAL (Corarl HR Screenshot 3) */}
      {browseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-in fade-in duration-150">
          <div className="bg-white border border-border rounded-xl shadow-2xl max-w-4xl w-full p-6 space-y-4">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <h3 className="text-base font-bold text-foreground">{$ui("Browse attendance log")}</h3>
              <button
                type="button"
                onClick={() => setBrowseModalOpen(false)}
                className="text-muted-foreground hover:text-foreground p-1 cursor-pointer"
              >
                <i className="ri-close-line text-xl" />
              </button>
            </div>

            {/* Filter Bar (Attached Search Bar + Date Range + Filter Button from Screenshot 3) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {/* Left: Attached Search */}
              <div className="flex items-center">
                <input
                  type="text"
                  value={browseSearchQuery}
                  onChange={(e) => setBrowseSearchQuery(e.target.value)}
                  placeholder={$ui("Search...")}
                  className="w-52 sm:w-64 px-3 py-1.5 bg-white border border-r-0 border-input rounded-l-lg text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#0077b6]"
                />
                <button
                  type="button"
                  className="px-3 py-1.5 bg-[#0077b6] hover:bg-[#005a8c] text-white rounded-r-lg text-xs flex items-center justify-center cursor-pointer transition-colors"
                >
                  <i className="ri-search-line text-sm" />
                </button>
              </div>

              {/* Right: Date Range with Arrows & Filter Button (Corarl HR "Show by Day") */}
              <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                <div className="flex items-center border border-border rounded-lg overflow-hidden bg-white text-xs shadow-2xs">
                  <button
                    type="button"
                    onClick={handlePrevDay}
                    className="px-2 py-1.5 hover:bg-accent text-foreground border-r border-border cursor-pointer"
                    title={$ui("Previous day")}
                  >
                    <i className="ri-arrow-left-s-line text-sm" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (datePickerInputRef.current) {
                        if ("showPicker" in HTMLInputElement.prototype) {
                          (datePickerInputRef.current as any).showPicker();
                        } else {
                          datePickerInputRef.current.focus();
                        }
                      }
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-foreground font-medium hover:bg-accent cursor-pointer"
                    title={$ui("Click to select specific day")}
                  >
                    <i className="ri-calendar-line text-[#0077b6] dark:text-sky-400" />
                    <span>{$ui(browseDateLabel)}</span>
                  </button>
                  <input
                    type="date"
                    ref={datePickerInputRef}
                    value={browseCurrentDate}
                    onChange={(e) => {
                      if (e.target.value) setBrowseCurrentDate(e.target.value);
                    }}
                    className="sr-only"
                  />
                  <button
                    type="button"
                    onClick={handleNextDay}
                    className="px-2 py-1.5 hover:bg-accent text-foreground border-l border-border cursor-pointer"
                    title={$ui("Next day")}
                  >
                    <i className="ri-arrow-right-s-line text-sm" />
                  </button>
                </div>

                <FilterFlyoutMenu
                  filterBranch={browseFilters.branch}
                  setFilterBranch={(branch) => setBrowseFilters((prev) => ({ ...prev, branch }))}
                  filterWorkLocation={browseFilters.workLocation}
                  setFilterWorkLocation={(workLocation) => setBrowseFilters((prev) => ({ ...prev, workLocation }))}
                  filterDivision={browseFilters.division}
                  setFilterDivision={(division) => setBrowseFilters((prev) => ({ ...prev, division }))}
                  filterDepartment={browseFilters.department}
                  setFilterDepartment={(department) => setBrowseFilters((prev) => ({ ...prev, department }))}
                  filterRole={browseFilters.role}
                  setFilterRole={(role) => setBrowseFilters((prev) => ({ ...prev, role }))}
                  filterEmploymentType={browseFilters.employmentType}
                  setFilterEmploymentType={(employmentType) => setBrowseFilters((prev) => ({ ...prev, employmentType }))}
                  filterEmployeeLevel={browseFilters.employeeLevel}
                  setFilterEmployeeLevel={(employeeLevel) => setBrowseFilters((prev) => ({ ...prev, employeeLevel }))}
                  branches={branches}
                  workLocations={workLocations}
                  divisions={divisions}
                  depts={departments}
                  positions={positions}
                  employeeTypes={employeeTypes}
                  employeeLevels={employeeLevels}
                />

                {hasActiveBrowseFilters && (
                  <button
                    type="button"
                    onClick={() =>
                      setBrowseFilters({
                        branch: "",
                        workLocation: "all",
                        division: "all",
                        department: "all",
                        role: "all",
                        employmentType: "all",
                        employeeLevel: "",
                      })
                    }
                    className="px-2.5 py-1 rounded-full border border-input bg-white hover:bg-accent text-muted-foreground hover:text-foreground dark:hover:text-slate-200 text-xs font-medium transition-colors cursor-pointer flex items-center gap-1 shadow-2xs"
                    title={$ui("Reset filters")}
                  >
                    <i className="ri-refresh-line text-xs" />
                    <span>{$ui("Reset")}</span>
                  </button>
                )}
              </div>
            </div>

            <TimeRequestBrowseTable employeeAttendanceLogs={employeeAttendanceLogs} selectedEmployee={selectedEmployee} browseSelectedIds={browseSelectedIds} setBrowseSelectedIds={setBrowseSelectedIds} isAllBrowseSelected={isAllBrowseSelected} handleToggleSelectAllBrowse={handleToggleSelectAllBrowse} />

            {/* Custom Date Quick Add */}
            <div className="flex items-center justify-between gap-3 pt-2 text-xs text-foreground flex-wrap">
              <div className="flex items-center gap-2">
                <span>{$ui("Or add missing punch date:")}</span>
                <input
                  type="date"
                  value={customDateInput}
                  onChange={(e) => setCustomDateInput(e.target.value)}
                  className="px-2 py-1 bg-white border border-border rounded text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddCustomDate}
                  className="px-3 py-1 bg-muted hover:bg-accent text-foreground rounded text-xs font-semibold cursor-pointer"
                >{$ui("Add Custom Date")}</button>
              </div>

              {/* Modal Action Buttons (Screenshot 3) */}
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={handleConfirmBrowseSelection}
                  className="px-5 py-2 bg-[#0077b6] hover:bg-[#005a8c] text-white rounded-lg text-xs font-bold cursor-pointer transition-colors shadow-xs"
                >{$ui("Select")}</button>

                <button
                  type="button"
                  onClick={() => setBrowseModalOpen(false)}
                  className="px-5 py-2 bg-white hover:bg-accent text-foreground border border-border rounded-lg text-xs font-semibold cursor-pointer transition-colors"
                >{$ui("Discard")}</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
