import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useLayoutEffect, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useDeferredTransitions } from "@/hooks/useDeferredTransitions";
import ScrollToTopButton from "@/components/ScrollToTopButton";
import { SIDEBAR_BREAKPOINT, SIDEBAR_WIDTH, useSidebar } from "@/components/layout/SidebarContext";
import { Button } from "@/shared/components/ui/button";
import type { Employee } from "../../../types";
import type { EmployeeMovement } from "@/features/employees-hr/status-changes/types";
import { ChangeStatusInfoSection } from "../../change-status/ChangeStatusInfoSection";
import { ChangeStatusAttachmentSection } from "../../change-status/ChangeStatusAttachmentSection";
import { ChangeStatusEmployeeSummary } from "../../change-status/ChangeStatusEmployeeSummary";
import { useEditMovementForm } from "./useEditMovementForm";

interface Props {
  open: boolean;
  onClose: () => void;
  employee: Employee;
  movement: EmployeeMovement | null;
  onSaved: (m: EmployeeMovement) => void;
}

export const EditMovementInfoModal: React.FC<Props> = ({
  open,
  onClose,
  employee,
  movement,
  onSaved,
}) => {
  const $ui = useAppUiText();
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const formScrollRef = useRef<HTMLFormElement>(null);
  const { collapsed } = useSidebar();
  const [isMobile, setIsMobile] = useState(window.innerWidth < SIDEBAR_BREAKPOINT);
  const transitionsOn = useDeferredTransitions();
  const form = useEditMovementForm({
    open,
    employee,
    movement,
    onSaved,
    onClose,
  });

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < SIDEBAR_BREAKPOINT);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);


  // A layout effect locks the page before the panel's first paint; see the Exit shell.
  useLayoutEffect(() => {
    if (!open) return;

    const body = document.body;
    const previousOverflow = body.style.overflow;
    const previousPaddingRight = body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;

    body.style.overflow = "hidden";
    if (scrollbarWidth > 0) body.style.paddingRight = `${scrollbarWidth}px`;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !form.saving) onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    requestAnimationFrame(() => dialogRef.current?.focus());

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      body.style.overflow = previousOverflow;
      body.style.paddingRight = previousPaddingRight;
    };
  }, [open, form.saving, onClose]);

  if (!open) return null;

  const leftOffset = isMobile ? 0 : (collapsed ? SIDEBAR_WIDTH.collapsed : SIDEBAR_WIDTH.expanded);

  const modalContent = (
    <>
      {/* Covers the whole page area below the global bar, so no page content can show through. */}
      <div
        aria-hidden="true"
        className="fixed top-[calc(5rem+env(safe-area-inset-top,0px))] left-0 right-0 bottom-0 z-20 bg-white"
      />
      <div
        ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
      className={`change-status-form fixed top-[calc(5rem+env(safe-area-inset-top,0px))] bottom-0 right-0 z-30 flex flex-col overflow-hidden border-l border-border bg-white font-display text-xs outline-none ${transitionsOn ? "transition-[left] duration-300 ease-in-out" : ""}`}
      style={{ left: leftOffset }}
    >
      <div className="flex items-center justify-between px-6 sm:px-8 py-2.5 border-b border-border bg-white">
        <h1 id={titleId} className="text-base sm:text-lg font-bold text-foreground tracking-tight">{$ui("Edit Change Status")}</h1>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-input bg-muted hover:bg-slate-200 text-xs font-medium text-foreground transition-colors cursor-pointer"
        >
          <i className="ri-arrow-left-s-line text-sm" />
          <span>{$ui("Back")}</span>
        </button>
      </div>

      <form ref={formScrollRef} onSubmit={form.handleSubmit} className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-white px-6 py-4 sm:px-8 sm:py-5">
        <div className="w-full space-y-4">
          {form.errorMsg && (
            <div role="alert" className="p-3 text-xs font-medium text-rose-700 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-md flex items-center gap-2">
              <i className="ri-error-warning-line text-base shrink-0" />
              <span>{form.errorMsg}</span>
            </div>
          )}

          {movement && movement.title.trim().toLowerCase() === "join" && (
            <p role="status" className="text-xs text-muted-foreground">
              {$ui("Correcting this Join record also updates the employee's joining info, unless a change status already owns those details.")}
            </p>
          )}
          {movement && movement.application_status == null && movement.title.trim().toLowerCase() !== "join" && (
            <p role="status" className="text-xs text-muted-foreground">
              {$ui("History-only edit. Employee details will not be repaired or changed.")}
            </p>
          )}
          <ChangeStatusEmployeeSummary employee={employee} />

          <div className="border-t border-border" />

          {/* Change Status Info Section */}
          <ChangeStatusInfoSection
            statusType={form.statusType}
            setStatusType={form.setStatusType}
            effectiveDate={form.effectiveDate}
            setEffectiveDate={form.setEffectiveDate}
            bu={form.bu}
            setBu={form.setBu}
            site={form.site}
            setSite={form.setSite}
            division={form.division}
            setDivision={form.setDivision}
            department={form.department}
            setDepartment={form.setDepartment}
            position={form.position}
            setPosition={form.setPosition}
            designation={form.position}
            setDesignation={form.setPosition}
            employeeType={form.employeeType}
            setEmployeeType={form.setEmployeeType}
            employeeLevel={form.employeeLevel}
            setEmployeeLevel={form.setEmployeeLevel}
            supervisor={form.supervisor}
            setSupervisor={form.setSupervisor}
            headOfDepartment={form.headOfDepartment}
            headOfDepartmentId={form.headOfDepartmentId}
            setHeadOfDepartment={form.setHeadOfDepartment}
            setHeadOfDepartmentId={form.setHeadOfDepartmentId}
            isSupervisorDropdownOpen={form.isSupervisorDropdownOpen}
            setIsSupervisorDropdownOpen={form.setIsSupervisorDropdownOpen}
            supervisorDropdownRef={form.supervisorDropdownRef}
            salaryType={form.salaryType}
            setSalaryType={form.setSalaryType}
            salary={form.salary}
            setSalary={form.setSalary}
            contractType={form.contractType}
            setContractType={form.setContractType}
            contractTypes={form.contractTypes}
            contractStartDate={form.contractStartDate}
            setContractStartDate={form.setContractStartDate}
            contractEndDate={form.contractEndDate}
            setContractEndDate={form.setContractEndDate}
            salaryAfterProbation={form.salaryAfterProbation}
            setSalaryAfterProbation={form.setSalaryAfterProbation}
            salaryAfterCurrency={form.salaryAfterCurrency}
            setSalaryAfterCurrency={form.setSalaryAfterCurrency}
            salaryAfterFreq={form.salaryAfterFreq}
            setSalaryAfterFreq={form.setSalaryAfterFreq}
            rateItems={form.rateItems}
            setRateItems={form.setRateItems}
            rateItemsLoading={form.rateItemsLoading}
            rawContractTypes={form.rawContractTypes}
            remark={form.remark}
            setRemark={form.setRemark}
            buOptions={form.allBuOptions}
            siteOptions={form.siteOptions}
            divisions={form.allDivisionOptions}
            departments={form.allDepartmentOptions}
            positions={form.allPositionOptions}
            employeeLevels={form.allEmployeeLevelOptions}
            supervisorOptions={form.supervisorOptions}
            onReloadBranches={form.reloadBranches}
            onReloadSites={form.reloadSites}
          />

          <div className="border-t border-border" />

          {/* Attachment Info Section */}
          <div>
            <ChangeStatusAttachmentSection
              attachmentFile={form.attachmentFile}
              setAttachmentFile={form.setAttachmentFile}
            />
            {movement?.document_url && !form.attachmentFile && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2 mt-2">
                <div className="md:col-span-3" />
                <div className="md:col-span-9 flex items-center gap-2 text-xs text-foreground">
                  <i className="ri-attachment-line text-sky-600" />
                  <span>{$ui("Existing File:")}</span>
                  <a
                    href={movement.document_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sky-600 hover:underline font-medium truncate max-w-xs"
                  >
                    {movement.document_name || $ui("View Document")}
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-border flex flex-wrap items-center gap-3">
            <Button
              type="submit"
              size="lg"
              disabled={form.saving}
              className="min-w-[12.5rem] px-6 text-sm font-semibold shadow-sm"
            >
              {form.saving ? (
                <>
                  <i className="ri-loader-4-line animate-spin text-base" />
                  <span>{$ui("Saving...")}</span>
                </>
              ) : (
                <>
                  <i className="ri-save-line text-base" />
                  <span>{$ui("Save")}</span>
                </>
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={onClose}
              disabled={form.saving}
              className="min-w-[12.5rem] px-6 text-sm font-semibold shadow-sm bg-muted hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700"
            >
              <i className="ri-close-line text-base" />
              <span>{$ui("Discard")}</span>
            </Button>
          </div>
        </div>
      </form>
        <ScrollToTopButton scrollContainerRef={formScrollRef} position="absolute" />
      </div>
    </>
  );

  return typeof document !== "undefined" ? createPortal(modalContent, document.body) : null;
};
