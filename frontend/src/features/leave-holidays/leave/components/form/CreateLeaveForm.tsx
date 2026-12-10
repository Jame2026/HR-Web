import React, { memo, useRef } from "react";
import type { Employee, LeaveFormData, LeaveTypeBalanceStats } from "../../types";
import { useCreateLeaveFormState } from "./useCreateLeaveFormState";
import { LeaveFormEmployeeSection } from "./LeaveFormEmployeeSection";
import { LeaveFormDatesSection } from "./LeaveFormDatesSection";
import { LeaveFormApproversSection } from "./LeaveFormApproversSection";
import { LeaveFormAttachmentSection } from "./LeaveFormAttachmentSection";
import { LeaveFormActions } from "./LeaveFormActions";
import { DirectCreateLeaveForm } from "./DirectCreateLeaveForm";
import { LeaveFormMobileActions } from "./LeaveFormMobileActions";
import { LeaveFormShell } from "./LeaveFormShell";
import { LeaveFormBalanceSummary } from "./LeaveFormBalanceSummary";
import { getLeaveTypeDisplay } from "../../utils/leaveDisplayUtils";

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
    canManage,
    isSuperAdmin,
    myApproverName,
    hrApprovers = [],
    getLeaveTypeStats,
    onSubmit,
    formMode = "self",
    isEmbedded = false,
    leaveTypes,
  } = props;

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

  const isEmployeeSelectorEditable = canManage || isSuperAdmin || formMode !== "self" || employees.length > 1;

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

  const heroType = formData.leave_type || "annual";
  let heroStats: LeaveTypeBalanceStats = { balance: 0, used: 0, available: 0, pending: 0 };
  if (state.selectedEmployee) {
    heroStats = formData.leave_type
      ? state.currentStats
      : getLeaveTypeStats(state.selectedEmployee.id, "annual");
  }
  const heroTypeLabel = formData.leave_type
    ? state.activeTypeCfg?.label || getLeaveTypeDisplay(formData.leave_type).fullName
    : getLeaveTypeDisplay("annual").fullName;
  const heroYear = new Date(formData.start_date || Date.now()).getFullYear();
  const contractType = (state.selectedEmployee?.contract_type || "").toLowerCase();
  const isProbation = ["probationary", "probation", "intern", "internship"].includes(contractType);
  const notEligible = isProbation && heroType === "annual";

  return (
    <LeaveFormShell
      onBack={onBack}
      onSubmit={onSubmit}
      isSuperAdmin={isSuperAdmin}
      formMode={formMode}
      isEmbedded={isEmbedded}
      formScrollRef={formScrollRef}
      detailHeader
      pageClassName="create-leave-page"
      hideMobileDrawerTab
    >
      <div className="create-leave-page-content space-y-4">
        <LeaveFormBalanceSummary
          hasEmployee={Boolean(state.selectedEmployee)}
          typeLabel={heroTypeLabel}
          year={heroYear}
          entitlement={toDayCount(heroStats.balance)}
          used={toDayCount(heroStats.used)}
          available={toDayCount(heroStats.available)}
          notEligible={notEligible}
        />

        <div className="create-leave-sections space-y-4">
          <LeaveFormEmployeeSection
            selectedEmployee={state.selectedEmployee}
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
            currentStats={state.currentStats}
            leaveTypeLabel={
              state.activeTypeCfg?.label ||
              (formData.leave_type ? getLeaveTypeDisplay(formData.leave_type).fullName : "")
            }
            isProbation={state.selectedEmployee?.contract_type === "probationary"}
          />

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

          <LeaveFormApproversSection
            lineManager={state.lineManager}
            myApproverName={myApproverName}
            supervisorName={state.supervisorName}
            headOfDepartmentName={state.headOfDepartmentName}
            hrApprovers={hrApprovers}
            selectedEmployee={state.selectedEmployee}
            employees={employees}
            approvalCondition={formData.approval_condition || "OR"}
            onApprovalConditionChange={(cond) =>
              setFormData((prev) => ({ ...prev, approval_condition: cond }))
            }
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
