import { DatePickerDMY } from "@/components/common/DatePickerDMY";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { Dispatch, SetStateAction } from "react";
import type { AttendanceRecord, Employee, WorkLocation } from "../../types";
import { TimeRequestBrowseFilters } from "./TimeRequestBrowseFilters";
import { TimeRequestBrowseDateRange } from "./TimeRequestBrowseDateRange";
import { TimeRequestBrowseTable } from "./TimeRequestBrowseTable";

interface BrowseFilters { status: string; branch: string; workLocation: string; division: string; department: string; role: string; employmentType: string; employeeLevel: string }
interface Props {
  loading: boolean; loadError: boolean;
  browseModalOpen: boolean; setBrowseModalOpen: Dispatch<SetStateAction<boolean>>;
  browseSearchQuery: string; setBrowseSearchQuery: Dispatch<SetStateAction<string>>;
  browseCurrentDate: string; setBrowseCurrentDate: Dispatch<SetStateAction<string>>; browseDateLabel: string;
  handlePrevDay: () => void; handleNextDay: () => void; browseEndDate: string; setBrowseEndDate: Dispatch<SetStateAction<string>>;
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
export function TimeRequestBrowseModal({ loading, loadError, browseModalOpen, setBrowseModalOpen, browseSearchQuery, setBrowseSearchQuery, browseCurrentDate, setBrowseCurrentDate, browseDateLabel, handlePrevDay, handleNextDay, browseEndDate, setBrowseEndDate, browseFilters, setBrowseFilters, branches, workLocations, divisions, departments, positions, employeeTypes, employeeLevels, hasActiveBrowseFilters, employeeAttendanceLogs, selectedEmployee, browseSelectedIds, setBrowseSelectedIds, isAllBrowseSelected, handleToggleSelectAllBrowse, customDateInput, setCustomDateInput, handleAddCustomDate, handleConfirmBrowseSelection }: Readonly<Props>) {
  const $ui = useAppUiText();
  return (
    <>
      {/* BROWSE ATTENDANCE LOG MODAL (Corarl HR Screenshot 3) */}
      {browseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 px-4 pb-8 pt-[8dvh] animate-in fade-in duration-150">
          <div className="relative w-full max-w-[1200px] shrink-0 overflow-visible rounded-xl border border-border bg-white p-6 shadow-2xl space-y-4">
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
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3">
              <div className="relative w-full sm:w-80">
                <i className="ri-search-line pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[#579dc6]" aria-hidden="true" />
                <input
                  type="search"
                  value={browseSearchQuery}
                  onChange={(e) => setBrowseSearchQuery(e.target.value)}
                  placeholder={$ui("Search...")}
                  aria-label={$ui("Search attendance logs")}
                  className="h-9 w-full rounded-lg border border-input bg-white pl-9 pr-9 text-xs text-foreground placeholder:text-muted-foreground transition-colors focus:border-[#3498db] focus:outline-none focus:ring-2 focus:ring-[#3498db]/15 [&::-webkit-search-cancel-button]:appearance-none"
                />
                {browseSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setBrowseSearchQuery("")}
                    aria-label={$ui("Clear search")}
                    className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sky-50 hover:text-[#3498db]"
                  >
                    <i className="ri-close-line text-sm" aria-hidden="true" />
                  </button>
                )}
              </div>

              {/* Right: Date Range with Arrows & Filter Button (Corarl HR "Show by Day") */}
              <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                <div className="flex items-center border border-[#579dc6] rounded-full bg-white text-xs">
                  <button
                    type="button"
                    onClick={handlePrevDay}
                    className="px-2 py-1.5 hover:bg-accent text-foreground border-r border-[#579dc6] text-[#579dc6] rounded-l-full cursor-pointer"
                    title={$ui("Previous day")}
                  >
                    <i className="ri-arrow-left-s-line text-sm" />
                  </button>
                  <TimeRequestBrowseDateRange
                    startDate={browseCurrentDate} endDate={browseEndDate} label={browseDateLabel}
                    onApply={(start, end) => {
                      setBrowseCurrentDate(start);
                      setBrowseEndDate(end);
                      setBrowseSelectedIds({});
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleNextDay}
                    className="px-2 py-1.5 hover:bg-accent text-foreground border-l border-[#579dc6] text-[#579dc6] rounded-r-full cursor-pointer"
                    title={$ui("Next day")}
                  >
                    <i className="ri-arrow-right-s-line text-sm" />
                  </button>
                </div>

                <TimeRequestBrowseFilters
                  filters={browseFilters} setFilters={setBrowseFilters}
                  branches={branches} workLocations={workLocations}
                  divisions={divisions} depts={departments} positions={positions}
                  employeeTypes={employeeTypes} employeeLevels={employeeLevels}
                />

                {hasActiveBrowseFilters && (
                  <button
                    type="button"
                    onClick={() =>
                      setBrowseFilters({
                        status: "all",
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

            <div className="min-h-36" aria-busy={loading}>
            {loading ? (
              <div role="status" className="flex min-h-36 flex-col items-center justify-center gap-3 py-8 text-xs text-muted-foreground">
                <span aria-hidden="true" className="h-7 w-7 rounded-full border-2 border-primary/15 border-t-primary motion-safe:animate-spin" />
                <span>{$ui("Loading...")}</span>
              </div>
            ) : loadError ? (
              <p role="alert" className="py-12 text-center text-xs text-destructive">{$ui("Unable to load attendance logs. Please try again.")}</p>
            ) : <TimeRequestBrowseTable employeeAttendanceLogs={employeeAttendanceLogs} selectedEmployee={selectedEmployee} browseSelectedIds={browseSelectedIds} setBrowseSelectedIds={setBrowseSelectedIds} isAllBrowseSelected={isAllBrowseSelected} handleToggleSelectAllBrowse={handleToggleSelectAllBrowse} />}
            </div>

            {/* Custom Date Quick Add */}
            <div className="flex items-center justify-between gap-3 pt-2 text-xs text-foreground flex-wrap">
              <div className="flex items-center gap-2">
                <span>{$ui("Or add missing punch date:")}</span>
                <div className="w-36">
                  <DatePickerDMY
                    value={customDateInput}
                    onChange={setCustomDateInput}
                    ariaLabel="Or add missing punch date:"
                    className="w-full pl-2 pr-8 py-1 bg-white border border-border rounded text-xs"
                  />
                </div>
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
                  disabled={loading || loadError || !Object.values(browseSelectedIds).some(Boolean)}
                  className="px-5 py-2 bg-[#0077b6] hover:bg-[#005a8c] text-white rounded-lg text-xs font-bold cursor-pointer transition-colors shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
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
