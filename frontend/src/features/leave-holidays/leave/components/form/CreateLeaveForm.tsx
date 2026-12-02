import React, { memo, useRef, useState } from "react";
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
  onSubmit: (e: React.FormEvent) => Promise<void>;
  formMode?: "self" | "for_employee" | "direct_create";
  isEmbedded?: boolean;
  leaveTypes?: import("../../services/leaveSettingsService").LeaveTypeSetting[];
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
    isBranchAdmin = false,
    isDirectHrApproval,
    myApproverName,
    hrApprovers = [],
    getLeaveTypeStats,
    onSubmit,
    formMode = "self",
    isEmbedded = false,
    leaveTypes,
  } = props;

  const [mobileStep, setMobileStep] = useState<1 | 2>(1);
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
  const scrollToTop = () => {
    if (isEmbedded) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      formScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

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

  return (
    <LeaveFormShell
      onBack={mobileStep === 2 ? () => { setMobileStep(1); scrollToTop(); } : onBack}
      onSubmit={onSubmit}
      isSuperAdmin={isSuperAdmin}
      formMode={formMode}
      isEmbedded={isEmbedded}
      formScrollRef={formScrollRef}
    >
      <div className={`space-y-4 ${mobileStep === 1 ? "block" : "hidden md:block"}`}>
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
        />

        <LeaveFormMobileActions
          step={1}
          onBack={onBack}
          onNext={() => { setMobileStep(2); scrollToTop(); }}
        />
      </div>

      <div className={`space-y-4 ${mobileStep === 2 ? "block" : "hidden md:block"}`}>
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

        <LeaveFormMobileActions
          step={2}
          submitting={submitting}
          formMode={formMode}
          onBack={() => { setMobileStep(1); scrollToTop(); }}
        />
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
