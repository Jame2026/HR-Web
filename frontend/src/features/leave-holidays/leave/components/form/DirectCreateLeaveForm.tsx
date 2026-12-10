import React from "react";
import type { Employee, LeaveFormData, LeaveTypeBalanceStats } from "../../types";
import { type LeaveTypeSetting } from "../../services/leaveSettingsService";
import { LeaveFormEmployeeSection } from "./LeaveFormEmployeeSection";
import { LeaveFormDatesSection } from "./LeaveFormDatesSection";
import { LeaveFormAttachmentSection } from "./LeaveFormAttachmentSection";
import { LeaveFormActions } from "./LeaveFormActions";
import { LeaveFormShell } from "./LeaveFormShell";
import { LeaveFormBalanceSummary } from "./LeaveFormBalanceSummary";
import { LeaveFormMobileActions } from "./LeaveFormMobileActions";
import { getLeaveTypeDisplay } from "../../utils/leaveDisplayUtils";

interface DirectCreateLeaveFormProps {
  onBack: () => void;
  isSuperAdmin: boolean;
  formMode: "self" | "for_employee" | "direct_create";
  isEmbedded?: boolean;
  onSubmit: (e: React.SubmitEvent<HTMLFormElement>) => Promise<void>;
  selectedEmployee: Employee | null;
  isEmployeeSelectorEditable: boolean;
  isEmpDropdownOpen: boolean;
  setIsEmpDropdownOpen: React.Dispatch<React.SetStateAction<boolean>>;
  empDropdownRef: React.RefObject<HTMLDivElement | null>;
  employeeSearch: string;
  setEmployeeSearch: (val: string) => void;
  filteredEmployees: Employee[];
  activeEmpId: string;
  onSelectEmployee: (empId: string) => void;
  supervisorName: string;
  headOfDepartmentName: string;
  formData: LeaveFormData;
  setFormData: React.Dispatch<React.SetStateAction<LeaveFormData>>;
  requestedDays: number;
  annualPreview?: { error?: string; loading: boolean };
  showDeductionPeriod: boolean;
  setShowDeductionPeriod: React.Dispatch<React.SetStateAction<boolean>>;
  currentStats: LeaveTypeBalanceStats;
  remainingAfterLeave: number | string;
  isOverBalance: boolean;
  activeLeaveTypes: LeaveTypeSetting[];
  activeTypeCfg: any;
  handleSelectSpecialCategory?: (catId: string) => void;
  handleSelectMaternityCategory?: (catId: string) => void;
  handleApply90DaysMaternity?: () => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  isDragOver: boolean;
  setIsDragOver: React.Dispatch<React.SetStateAction<boolean>>;
  handleFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handleFileDrop: (e: React.DragEvent) => void;
  handleRemoveAttachment: (index?: number) => void;
  submitting: boolean;
  handleExportSlip: () => void;
}

export function DirectCreateLeaveForm({
  onBack,
  isSuperAdmin,
  formMode,
  isEmbedded,
  onSubmit,
  selectedEmployee,
  isEmployeeSelectorEditable,
  isEmpDropdownOpen,
  setIsEmpDropdownOpen,
  empDropdownRef,
  employeeSearch,
  setEmployeeSearch,
  filteredEmployees,
  activeEmpId,
  onSelectEmployee,
  supervisorName,
  headOfDepartmentName,
  formData,
  setFormData,
  requestedDays,
  annualPreview,
  showDeductionPeriod,
  setShowDeductionPeriod,
  currentStats,
  remainingAfterLeave,
  isOverBalance,
  activeLeaveTypes,
  activeTypeCfg,
  handleSelectSpecialCategory,
  handleSelectMaternityCategory,
  handleApply90DaysMaternity,
  fileInputRef,
  isDragOver,
  setIsDragOver,
  handleFileChange,
  handleFileDrop,
  handleRemoveAttachment,
  submitting,
  handleExportSlip,
}: Readonly<DirectCreateLeaveFormProps>) {
  const heroType = formData.leave_type || "annual";
  const heroTypeLabel = formData.leave_type
    ? activeTypeCfg?.label || getLeaveTypeDisplay(formData.leave_type).fullName
    : getLeaveTypeDisplay("annual").fullName;
  const heroYear = new Date(formData.start_date || Date.now()).getFullYear();
  const contractType = (selectedEmployee?.contract_type || "").toLowerCase();
  const isProbation = ["probationary", "probation", "intern", "internship"].includes(contractType);
  const notEligible = isProbation && heroType === "annual";
  const toDayCount = (value: number | string | undefined | null) => {
    if (value === "No limit" || value === "Unlimited" || value === undefined || value === null) return 0;
    const num = Number(value);
    return Number.isFinite(num) ? num : 0;
  };

  return (
    <LeaveFormShell
      onBack={onBack}
      onSubmit={onSubmit}
      isSuperAdmin={isSuperAdmin}
      formMode={formMode}
      isEmbedded={isEmbedded}
      detailHeader
      pageClassName="create-leave-page"
      hideMobileDrawerTab
    >
      <div className="create-leave-page-content space-y-4">
        <LeaveFormBalanceSummary
          hasEmployee={Boolean(selectedEmployee)}
          typeLabel={heroTypeLabel}
          year={heroYear}
          entitlement={toDayCount(currentStats.balance)}
          used={toDayCount(currentStats.used)}
          available={toDayCount(currentStats.available)}
          notEligible={notEligible}
        />

        <div className="create-leave-sections space-y-4">
      <LeaveFormEmployeeSection
        selectedEmployee={selectedEmployee}
        isEmployeeSelectorEditable={isEmployeeSelectorEditable}
        isEmpDropdownOpen={isEmpDropdownOpen}
        setIsEmpDropdownOpen={setIsEmpDropdownOpen}
        empDropdownRef={empDropdownRef}
        employeeSearch={employeeSearch}
        setEmployeeSearch={setEmployeeSearch}
        filteredEmployees={filteredEmployees}
        activeEmpId={activeEmpId}
        onSelectEmployee={onSelectEmployee}
        supervisorName={supervisorName}
        headOfDepartmentName={headOfDepartmentName}
        currentStats={currentStats}
        leaveTypeLabel={
          activeTypeCfg?.label ||
          (formData.leave_type ? getLeaveTypeDisplay(formData.leave_type).fullName : "")
        }
      />

      <LeaveFormDatesSection
        formData={formData}
        setFormData={setFormData}
        requestedDays={requestedDays}
        annualPreview={annualPreview}
        showDeductionPeriod={showDeductionPeriod}
        setShowDeductionPeriod={setShowDeductionPeriod}
        remainingAfterLeave={remainingAfterLeave}
        isOverBalance={isOverBalance}
        leaveTypes={activeLeaveTypes}
        activeTypeCfg={activeTypeCfg}
        selectedEmployee={selectedEmployee}
        handleSelectSpecialCategory={handleSelectSpecialCategory}
        handleSelectMaternityCategory={handleSelectMaternityCategory}
        handleApply90DaysMaternity={handleApply90DaysMaternity}
      />

      <LeaveFormAttachmentSection
        formData={formData}
        activeTypeCfg={activeTypeCfg}
        fileInputRef={fileInputRef}
        isDragOver={isDragOver}
        setIsDragOver={setIsDragOver}
        handleFileChange={handleFileChange}
        handleFileDrop={handleFileDrop}
        handleRemoveAttachment={handleRemoveAttachment}
      />

          <LeaveFormMobileActions submitting={submitting} onBack={onBack} />
        </div>
      </div>

      <div className="hidden md:block">
        <LeaveFormActions
          submitting={submitting}
          isSuperAdmin={isSuperAdmin}
          formMode={formMode}
          onExportSlip={handleExportSlip}
          onBack={onBack}
        />
      </div>
    </LeaveFormShell>
  );
}
