import React, { memo, useRef } from "react";
import type { Employee, LeaveFormData, LeaveTypeBalanceStats } from "../../types";
import { useCreateLeaveFormState } from "./useCreateLeaveFormState";
import { LeaveFormEmployeeSection } from "./LeaveFormEmployeeSection";
import { LeaveFormDatesSection } from "./LeaveFormDatesSection";
import { LeaveFlowApproversSection } from "./LeaveFlowApproversSection";
import { LeaveFormAttachmentSection } from "./LeaveFormAttachmentSection";
import { LeaveFormActions } from "./LeaveFormActions";
import { DirectCreateLeaveForm } from "./DirectCreateLeaveForm";
import { LeaveFormMobileActions } from "./LeaveFormMobileActions";
import { LeaveFormShell } from "./LeaveFormShell";
import { LeaveFormBalanceSummary } from "./LeaveFormBalanceSummary";
import { LeaveFormTypeBalances } from "./LeaveFormTypeBalances";
import { getLeaveBlockReason } from "./leaveFormHelpers";
import { toast } from "@/components/Toast";
import { useUiText } from "@/hooks/useUiText";
import { getLeaveTypeDisplay, stripKhmerParenthetical } from "../../utils/leaveDisplayUtils";
import type { LeaveBalance } from "../../utils/leaveBalance";

export interface CreateLeaveFormProps {
  onBack: () => void;
  employees: Employee[];
  myEmployee: Employee | null;
  formData: LeaveFormData;
  setFormData: React.Dispatch<React.SetStateAction<LeaveFormData>>;
  submitting: boolean;
  canManage: boolean;
  isSuperAdmin: boolean;
  isBranchAdmin?: boolean;
  isDirectHrApproval?: boolean;
  myApproverName: string;
  hrApprovers?: Employee[];
  getLeaveTypeStats: (empId: string, type: string) => LeaveTypeBalanceStats;
  getLeaveBalance: (employeeId: string, year?: number, type?: string) => LeaveBalance;
  onSubmit: (e: React.SubmitEvent<HTMLFormElement>) => Promise<void>;
  formMode?: "self" | "for_employee" | "direct_create";
  isEmbedded?: boolean;
  leaveTypes?: import("../../services/leaveSettingsService").LeaveTypeSetting[];
}

function toDayCount(value: number | string | undefined | null): number {
  if (value === "No limit" || value === "Unlimited" || value === undefined || value === null) {
    return 0;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

export const CreateLeaveForm = memo(function CreateLeaveForm(props: CreateLeaveFormProps) {
  const {
    onBack,
    employees,
    myEmployee,
    formData,
    setFormData,
    submitting,
    isSuperAdmin,
    myApproverName,
    getLeaveTypeStats,
    getLeaveBalance,
    onSubmit,
    formMode = "self",
    isEmbedded = false,
    leaveTypes,
  } = props;

  const $ui = useUiText();
  const formScrollRef = useRef<HTMLFormElement>(null);

  const state = useCreateLeaveFormState({
    employees,
    myEmployee,
    formData,
    setFormData,
    isSuperAdmin,
    myApproverName,
    getLeaveTypeStats,
    leaveTypes,
    formMode,
  });

  const isEmployeeSelectorEditable = formMode !== "self";

  if (formMode === "direct_create") {
    return (
      <DirectCreateLeaveForm
        {...props}
        {...state}
        formMode="direct_create"
        isEmployeeSelectorEditable={isEmployeeSelectorEditable}
        onSelectEmployee={(empId) => setFormData((prev) => ({ ...prev, employee_id: empId }))}
      />
    );
  }

  const balanceYear = new Date(formData.start_date || Date.now()).getFullYear();
  const selectedEmpId = state.selectedEmployee?.id || "";
  const annualBalance = selectedEmpId ? getLeaveBalance(selectedEmpId, balanceYear) : null;
  const selectedType = formData.leave_type;
  const typeBalance =
    selectedEmpId && selectedType ? getLeaveBalance(selectedEmpId, balanceYear, selectedType) : null;
  const typeLabel =
    stripKhmerParenthetical(state.activeTypeCfg.label || "") || getLeaveTypeDisplay(selectedType).fullName;
  const handleFormSubmit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    const blockReason = getLeaveBlockReason(selectedType, state.activeTypeCfg.excludedContractTypes, state.selectedEmployee, annualBalance);
    if (blockReason) {
      event.preventDefault();
      toast.error($ui(blockReason, { value0: $ui(typeLabel) }));
      return;
    }
    await onSubmit(event);
  };
  const typeStats: LeaveTypeBalanceStats = {
    balance: typeBalance?.entitlement ?? 0,
    used: typeBalance?.used ?? 0,
    available: typeBalance?.available ?? 0,
    pending: 0,
  };

  return (
    <LeaveFormShell
      onBack={onBack}
      onSubmit={handleFormSubmit}
      isSuperAdmin={isSuperAdmin}
      formMode={formMode}
      isEmbedded={isEmbedded}
      formScrollRef={formScrollRef}
      detailHeader
      pageClassName="create-leave-page"
      hideMobileDrawerTab
    >
      <div className="create-leave-page-content space-y-3">
        <div className="create-leave-sections space-y-3">
          <LeaveFormEmployeeSection
            selectedEmployee={state.selectedEmployee}
            workStatus={annualBalance?.workStatus}
            isEmployeeSelectorEditable={isEmployeeSelectorEditable}
            isEmpDropdownOpen={state.isEmpDropdownOpen}
            setIsEmpDropdownOpen={state.setIsEmpDropdownOpen}
            empDropdownRef={state.empDropdownRef}
            employeeSearch={state.employeeSearch}
            setEmployeeSearch={state.setEmployeeSearch}
            filteredEmployees={state.filteredEmployees}
            activeEmpId={state.activeEmpId}
            onSelectEmployee={(empId) => setFormData((prev) => ({ ...prev, employee_id: empId }))}
            supervisorName={state.supervisorName}
            headOfDepartmentName={state.headOfDepartmentName}
          />

          {typeBalance && (
            <>
              <LeaveFormBalanceSummary
                hasEmployee
                typeLabel={typeLabel}
                year={balanceYear}
                entitlement={toDayCount(typeBalance.entitlement)}
                used={toDayCount(typeBalance.used)}
                available={toDayCount(typeBalance.available)}
              />
              <LeaveFormTypeBalances
                currentStats={typeStats}
                leaveTypeLabel={typeLabel}
              />
            </>
          )}

          <LeaveFormDatesSection
            formData={formData}
            setFormData={setFormData}
            requestedDays={state.requestedDays}
            annualPreview={state.annualPreview}
            showDeductionPeriod={state.showDeductionPeriod}
            setShowDeductionPeriod={state.setShowDeductionPeriod}
            remainingAfterLeave={state.remainingAfterLeave}
            isOverBalance={state.isOverBalance}
            leaveTypes={state.activeLeaveTypes}
            activeTypeCfg={state.activeTypeCfg}
            selectedEmployee={state.selectedEmployee}
            handleSelectSpecialCategory={state.handleSelectSpecialCategory}
            handleSelectMaternityCategory={state.handleSelectMaternityCategory}
            handleApply90DaysMaternity={state.handleApply90DaysMaternity}
          />

          <LeaveFlowApproversSection
            employeeId={state.activeEmpId}
            leaveDays={state.requestedDays}
            calculatingDays={state.annualPreview.loading}
          />

          <LeaveFormAttachmentSection
            formData={formData}
            activeTypeCfg={state.activeTypeCfg}
            fileInputRef={state.fileInputRef}
            isDragOver={state.isDragOver}
            setIsDragOver={state.setIsDragOver}
            handleFileChange={state.handleFileChange}
            handleFileDrop={state.handleFileDrop}
            handleRemoveAttachment={state.handleRemoveAttachment}
          />

          <LeaveFormMobileActions submitting={submitting} onBack={onBack} />
        </div>
      </div>

      <div className="hidden md:block">
        <LeaveFormActions
          submitting={submitting}
          isSuperAdmin={isSuperAdmin}
          formMode={formMode}
          onExportSlip={state.handleExportSlip}
          onBack={onBack}
        />
      </div>
    </LeaveFormShell>
  );
});
