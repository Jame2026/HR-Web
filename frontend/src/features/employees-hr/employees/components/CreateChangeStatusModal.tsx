import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import ScrollToTopButton from "@/components/ScrollToTopButton";
import { useSidebar } from "@/components/layout/SidebarContext";
import type { CreateChangeStatusModalProps } from "./change-status/types";
import { useChangeStatusForm } from "./change-status/useChangeStatusForm";
import { ChangeStatusEmployeeSection } from "./change-status/ChangeStatusEmployeeSection";
import { ChangeStatusEmployeeSummary } from "./change-status/ChangeStatusEmployeeSummary";
import { ChangeStatusInfoSection } from "./change-status/ChangeStatusInfoSection";
import { ChangeStatusAttachmentSection } from "./change-status/ChangeStatusAttachmentSection";
import { formatKhmerFullName } from "@/shared/lib/employeeName";

export const CreateChangeStatusModal: React.FC<CreateChangeStatusModalProps> = ({
  isOpen,
  onClose,
  employees,
  branches = [],
  divisions = [],
  departments = [],
  positions = [],
  preselectedEmployeeId,
  onSuccess,
}) => {
  const $ui = useAppUiText();
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const formScrollRef = useRef<HTMLFormElement>(null);
  const { collapsed } = useSidebar();
  const [isMobile, setIsMobile] = useState(window.innerWidth < 1024);
  const form = useChangeStatusForm({
    isOpen,
    employees,
    branches,
    divisions,
    departments,
    positions,
    preselectedEmployeeId,
    onSuccess,
    onClose,
  });

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 1024);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const body = document.body;
    const previousOverflow = body.style.overflow;
    const previousPaddingRight = body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;

    body.style.overflow = "hidden";
    if (scrollbarWidth > 0) body.style.paddingRight = `${scrollbarWidth}px`;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !form.submitting) onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    requestAnimationFrame(() => dialogRef.current?.focus());

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      body.style.overflow = previousOverflow;
      body.style.paddingRight = previousPaddingRight;
    };
  }, [isOpen, form.submitting, onClose]);

  if (!isOpen) return null;

  const leftOffset = isMobile ? 0 : (collapsed ? 64 : 260);
  const modalContent = (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
      className="change-status-form fixed top-0 bottom-0 right-0 z-[60] flex flex-col overflow-hidden border-l border-border bg-white font-display text-xs outline-none animate-fullscreen-cover transition-[left] duration-300 ease-in-out"
      style={{ left: leftOffset }}
    >
      <div className="flex items-center justify-between px-6 sm:px-8 py-2.5 border-b border-border bg-white">
        <h1 id={titleId} className="text-base sm:text-lg font-bold text-foreground tracking-tight">{$ui("Create Change Status")}</h1>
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
        <div className="mx-auto w-full max-w-7xl space-y-4">
          {form.errorMsg && (
            <div className="p-3 text-xs font-medium text-rose-700 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-md flex items-center gap-2">
              <i className="ri-error-warning-line text-base shrink-0" />
              <span>{form.errorMsg}</span>
            </div>
          )}

          <ChangeStatusEmployeeSection
            empSearchQuery={form.empSearchQuery}
            setEmpSearchQuery={form.setEmpSearchQuery}
            isEmpDropdownOpen={form.isEmpDropdownOpen}
            setIsEmpDropdownOpen={form.setIsEmpDropdownOpen}
            empDropdownRef={form.empDropdownRef}
            filteredEmployees={form.filteredEmployees}
            selectedEmpId={form.selectedEmpId}
            onSelectEmployee={(emp) => {
              form.setSelectedEmpId(emp.id);
              form.setEmpSearchQuery(formatKhmerFullName(emp));
              form.setIsEmpDropdownOpen(false);
            }}
          />

          {form.selectedEmployee && <ChangeStatusEmployeeSummary employee={form.selectedEmployee} />}

          <div className="border-t border-border" />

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
            designation={form.designation}
            setDesignation={form.setDesignation}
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
            onReloadSites={form.reloadWorkLocations}
          />

          <div className="border-t border-border" />

          <ChangeStatusAttachmentSection
            attachmentFile={form.attachmentFile}
            setAttachmentFile={form.setAttachmentFile}
          />

          {/* Footer Actions */}
          <div className="pt-2.5 border-t border-border flex items-center gap-2">
            <button
              type="submit"
              disabled={form.submitting || !form.selectedEmployee}
              className="px-4 py-1.5 rounded bg-primary hover:bg-[#1E3066] text-primary-foreground text-xs font-medium flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-50"
            >
              {form.submitting ? (
                <>
                  <i className="ri-loader-4-line animate-spin text-xs" />
                  <span>{$ui("Saving...")}</span>
                </>
              ) : (
                <>
                  <i className="ri-save-line text-xs" />
                  <span>{$ui("Save")}</span>
                  <i className="ri-arrow-down-s-line text-[10px] text-slate-300" />
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              disabled={form.submitting}
              className="px-3.5 py-1.5 rounded bg-muted hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-foreground text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer border border-border"
            >
              <i className="ri-close-line text-xs" />
              <span>{$ui("Discard")}</span>
            </button>
          </div>
        </div>
      </form>
      <ScrollToTopButton scrollContainerRef={formScrollRef} position="absolute" />
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modalContent, document.body) : null;
};
