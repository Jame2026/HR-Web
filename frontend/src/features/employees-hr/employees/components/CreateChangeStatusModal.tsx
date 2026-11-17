import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { createPortal } from "react-dom";
import type { CreateChangeStatusModalProps } from "./change-status/types";
import { useChangeStatusForm } from "./change-status/useChangeStatusForm";
import { ChangeStatusEmployeeSection } from "./change-status/ChangeStatusEmployeeSection";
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

  if (!isOpen) return null;

  const modalContent = (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/50 backdrop-blur-xs overflow-y-auto animate-in fade-in-50">
      <div className="bg-white border border-border rounded-lg shadow-2xl w-full max-w-4xl max-h-[94vh] flex flex-col overflow-hidden my-auto text-xs">
        {/* Header */}
        <div className="px-6 py-3 border-b border-border flex items-center justify-between bg-white sticky top-0 z-10">
          <h2 className="text-base font-normal text-foreground tracking-tight">{$ui("Create Change Status")}</h2>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 rounded bg-muted hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-foreground text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer border border-border"
          >
            <i className="ri-arrow-left-line text-xs" />
            <span>{$ui("Back")}</span>
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={form.handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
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
          <div className="pt-3 border-t border-border flex items-center gap-2">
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
        </form>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modalContent, document.body) : null;
};
