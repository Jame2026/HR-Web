import { ApprovalPreview } from "@/features/system-admin-audit/approval-flows/ApprovalPreview";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useId, useState, useEffect } from "react";
import type { Employee, WorkLocation, AttendanceRecord } from "../../types";
import { createTimeRequestSubmit } from "./createTimeRequestSubmit";
import type { TimeRequestRowItem } from "./timeRequestViewUtils";
import { useTimeRequestCreationAccess } from "../../hooks/useTimeRequestCreationAccess";
import { TimeRequestFormEmployee } from "./TimeRequestFormEmployee";
import { useTimeRequestEmployee } from "./useTimeRequestEmployee";
import { TimeRequestFormInfo } from "./TimeRequestFormInfo";
import { TimeRequestBrowseModal } from "./TimeRequestBrowseModal";
import { useTimeRequestBrowseState } from "./useTimeRequestBrowseState";
import { useTimeRequestBrowseData } from "./useTimeRequestBrowseData";
import { useTimeRequestBrowseActions } from "./useTimeRequestBrowseActions";
import { TimeRequestAttachmentSection } from "./TimeRequestAttachmentSection";
import { TimeRequestApproverSection } from "./TimeRequestApproverSection";

interface CreateTimeRequestForViewProps {
  autoApprove?: boolean;
  mode?: "self" | "for-employee";
  currentEmployee?: Employee | null;
  employees: Employee[];
  workLocations: WorkLocation[];
  branches?: { id: string; name: string }[];
  divisions?: string[];
  departments?: string[];
  positions?: string[];
  employeeTypes?: string[];
  employeeLevels?: string[];
  currentUserId?: string | null;
  actorName?: string;
  actorRole?: string;
  onBack: () => void;
  onSuccess: () => void;
  allRecords?: AttendanceRecord[];
}

/**
 * Compose the correction form and reset draft dates when the target employee changes.
 */
export function CreateTimeRequestForView({
  mode = "for-employee",
  autoApprove = false,
  currentEmployee = null,
  employees,
  workLocations,
  branches = [],
  divisions = [],
  departments = [],
  positions = [],
  employeeTypes = [],
  employeeLevels = [],
  currentUserId,
  actorName = "HR Administrator",
  actorRole = "hr_admin",
  onBack,
  onSuccess,
  allRecords = [],
}: Readonly<CreateTimeRequestForViewProps>) {
  const $ui = useAppUiText();
  const formId = useId();
  const [hasEntered, setHasEntered] = useState(false);
  const isSelfRequest = mode === "self";
  const { canCreateSelf, canCreateForMember, canCreateDirect } = useTimeRequestCreationAccess(currentEmployee);
  const canCreateTimeRequest = autoApprove ? canCreateDirect : isSelfRequest ? canCreateSelf : canCreateForMember;
  const { selectedEmployeeId, selectedEmployee, setChosenEmployeeId, employeeSearchQuery, setEmployeeSearchQuery, isEmployeeDropdownOpen, setIsEmployeeDropdownOpen, highlightedIndex, setHighlightedIndex, dropdownRef, filteredEmployees, loadingApprovers, assignedApprover, activeEmployee, supervisorDisplayName, headOfDepartmentDisplayName } = useTimeRequestEmployee(employees, currentEmployee, isSelfRequest);
  const [rows, setRows] = useState<TimeRequestRowItem[]>([]);
  const hasTimeRequestInfo = rows.length > 0 && rows.every(row => row.newClockIn || row.newClockOut);
  const [generalRemark, setGeneralRemark] = useState<string>("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const { browseModalOpen, setBrowseModalOpen, browseSearchQuery, setBrowseSearchQuery, browseCurrentDate, setBrowseCurrentDate, browseFilters, setBrowseFilters, browseSelectedIds, setBrowseSelectedIds, customDateInput, setCustomDateInput, hasActiveBrowseFilters, browseEndDate, setBrowseEndDate, browseDateLabel, handlePrevDay, handleNextDay, handleOpenBrowse } = useTimeRequestBrowseState(selectedEmployeeId);

  /**
   * Skip entry animation when reduced motion is requested and monitor preference changes.
   */
  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    /**
     * Finish form entry immediately when reduced motion is requested.
     */
    const finishWithoutMotion = () => { if (reducedMotion.matches) setHasEntered(true); };
    finishWithoutMotion();
    reducedMotion.addEventListener("change", finishWithoutMotion);
    return () => reducedMotion.removeEventListener("change", finishWithoutMotion);
  }, []);

  /**
   * Clear draft rows and browse selection when the target employee changes.
   */
  useEffect(() => {
    setRows([]);
    setBrowseSelectedIds({});
    setBrowseModalOpen(false);
  }, [selectedEmployeeId, setBrowseSelectedIds, setBrowseModalOpen]);

  const { employeeAttendanceLogs: logs, loading: browseLoading, loadError: browseLoadError } = useTimeRequestBrowseData({ selectedEmployeeId, browseCurrentDate, browseEndDate, browseModalOpen, browseFilters, hasActiveBrowseFilters, isSelfRequest, currentEmployee, selectedEmployee, employees, allRecords, browseSearchQuery });

  const employeeAttendanceLogs = logs.map(log => {
    const pending = log.browse_schedule?.pending;
    return { ...log, disabled: Boolean(pending?.in && pending.out) || rows.some(row => row.date === log.date) };
  });

  const { isAllBrowseSelected, handleToggleSelectAllBrowse, handleConfirmBrowseSelection, handleAddCustomDate, handleRemoveRow, handleUpdateRowTime, handleSaveRow } = useTimeRequestBrowseActions({ employeeAttendanceLogs, browseSelectedIds, setBrowseSelectedIds, rows, setRows, selectedEmployeeId, setChosenEmployeeId, isSelfRequest, setBrowseModalOpen, customDateInput });

  const handleSubmit = createTimeRequestSubmit({ autoApprove, canCreateTimeRequest, selectedEmployeeId, selectedEmployee, isSelfRequest, rows, selectedFiles, generalRemark, currentUserId, actorName, actorRole, setSubmitting, onSuccess });

  if (!canCreateTimeRequest) return null;

  return (
    <div className="w-full space-y-6 pb-12 font-sans">
      {/* Top Header Bar - Matches Corarl HR Screenshot */}
      <div className="flex items-center justify-between gap-4 pb-2">
        <h1 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">
          {autoApprove ? $ui("Create New Time Request") : isSelfRequest ? $ui("Create Time Request") : $ui("Create Time Request for Member")}
        </h1>

        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-accent text-foreground border border-border rounded-lg text-xs font-semibold transition-all cursor-pointer shadow-2xs"
        >
          <i className="ri-arrow-left-line text-sm" />
          <span>{$ui("Back")}</span>
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className={`space-y-6 ${hasEntered ? "" : "time-request-page-enter"}`}
        onAnimationEnd={(event) => {
          if (event.target === event.currentTarget && event.animationName === "timeRequestPageEnter") setHasEntered(true);
        }}
      >
        {/* Main Card Container */}
        <div className="bg-white border border-border rounded-2xl p-6 sm:p-8 shadow-xs space-y-8">
          <TimeRequestFormEmployee formId={formId} isSelfRequest={isSelfRequest} selectedEmployee={selectedEmployee} setChosenEmployeeId={setChosenEmployeeId} employeeSearchQuery={employeeSearchQuery} setEmployeeSearchQuery={setEmployeeSearchQuery} isEmployeeDropdownOpen={isEmployeeDropdownOpen} setIsEmployeeDropdownOpen={setIsEmployeeDropdownOpen} dropdownRef={dropdownRef} filteredEmployees={filteredEmployees} highlightedIndex={highlightedIndex} setHighlightedIndex={setHighlightedIndex} activeEmployee={activeEmployee} supervisorDisplayName={supervisorDisplayName} headOfDepartmentDisplayName={headOfDepartmentDisplayName} />

          {/* Horizontal Section Divider */}
          <hr className="border-t border-border" />

          <TimeRequestFormInfo workLocations={workLocations} onSaveRow={handleSaveRow} formId={formId} rows={rows} selectedEmployeeId={selectedEmployeeId} selectedEmployee={selectedEmployee} onBrowse={handleOpenBrowse} handleUpdateRowTime={handleUpdateRowTime} handleRemoveRow={handleRemoveRow} generalRemark={generalRemark} setGeneralRemark={setGeneralRemark} />

          {!autoApprove && selectedEmployee && (
            <>
              <hr className="border-t border-border" />
              <ApprovalPreview module="time_request" employeeId={selectedEmployeeId}>
                <TimeRequestApproverSection loading={loadingApprovers} approver={assignedApprover} />
              </ApprovalPreview>
            </>
          )}

          {/* Horizontal Section Divider */}
          <hr className="border-t border-border" />

          <TimeRequestAttachmentSection formId={formId} selectedFiles={selectedFiles} setSelectedFiles={setSelectedFiles} disabled={submitting} />

          {/* Horizontal Section Divider */}
          <hr className="border-t border-border" />

          {/* Footer Buttons */}
          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={submitting || (!autoApprove && loadingApprovers) || !selectedEmployee || !selectedFiles.length || !hasTimeRequestInfo}
              aria-busy={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0077b6] enabled:hover:bg-[#005a8c] text-white rounded text-xs font-semibold transition-all shadow-2xs cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <span aria-hidden="true" className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />
                  <span>{$ui("Saving...")}</span>
                </>
              ) : (
                <>
                  <i className="ri-save-line text-xs" />
                  <span>{$ui("Save")}</span>
                  <i className="ri-arrow-down-s-line text-xs ml-0.5" />
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-accent text-foreground border border-input rounded text-xs font-semibold transition-colors cursor-pointer shadow-2xs"
            >
              <i className="ri-close-line text-xs" />
              <span>{$ui("Discard")}</span>
            </button>
          </div>
        </div>
      </form>

      <TimeRequestBrowseModal loading={browseLoading} loadError={browseLoadError} browseModalOpen={browseModalOpen} setBrowseModalOpen={setBrowseModalOpen} browseSearchQuery={browseSearchQuery} setBrowseSearchQuery={setBrowseSearchQuery} browseCurrentDate={browseCurrentDate} setBrowseCurrentDate={setBrowseCurrentDate} browseDateLabel={browseDateLabel} handlePrevDay={handlePrevDay} handleNextDay={handleNextDay} browseEndDate={browseEndDate} setBrowseEndDate={setBrowseEndDate} browseFilters={browseFilters} setBrowseFilters={setBrowseFilters} branches={branches} workLocations={workLocations} divisions={divisions} departments={departments} positions={positions} employeeTypes={employeeTypes} employeeLevels={employeeLevels} hasActiveBrowseFilters={hasActiveBrowseFilters} employeeAttendanceLogs={employeeAttendanceLogs} selectedEmployee={selectedEmployee} browseSelectedIds={browseSelectedIds} setBrowseSelectedIds={setBrowseSelectedIds} isAllBrowseSelected={isAllBrowseSelected} handleToggleSelectAllBrowse={handleToggleSelectAllBrowse} customDateInput={customDateInput} setCustomDateInput={setCustomDateInput} handleAddCustomDate={handleAddCustomDate} handleConfirmBrowseSelection={handleConfirmBrowseSelection} />
    </div>
  );
}
