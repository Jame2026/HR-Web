import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { createPortal } from "react-dom";
import type { Employee } from "../../../types";
import type { EmployeeMovement } from "@/features/employees-hr/status-changes/types";
import { ChangeStatusInfoSection } from "../../change-status/ChangeStatusInfoSection";
import { ChangeStatusAttachmentSection } from "../../change-status/ChangeStatusAttachmentSection";
import { EditMovementEmployeeBanner } from "./EditMovementEmployeeBanner";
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
  const form = useEditMovementForm({
    open,
    employee,
    movement,
    onSaved,
    onClose,
  });

  if (!open) return null;

  const modalContent = (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/50 backdrop-blur-xs overflow-y-auto animate-in fade-in-50">
      <div className="bg-white border border-border rounded-lg shadow-2xl w-full max-w-4xl max-h-[94vh] flex flex-col overflow-hidden my-auto text-xs">
        {/* Header */}
        <div className="px-6 py-3 border-b border-border flex items-center justify-between bg-white sticky top-0 z-10">
          <h2 className="text-base font-normal text-foreground tracking-tight">{$ui("Edit Change Status")}</h2>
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

          {/* Employee Info Banner */}
          <EditMovementEmployeeBanner employee={employee} />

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
          <div className="pt-3 border-t border-border flex items-center gap-2">
            <button
              type="submit"
              disabled={form.saving}
              className="px-4 py-1.5 rounded bg-primary hover:bg-[#1E3066] text-primary-foreground text-xs font-medium flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-50"
            >
              {form.saving ? (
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
              disabled={form.saving}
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
