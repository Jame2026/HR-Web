import React from "react";
import type { Employee, LeaveFormData, LeaveTypeBalanceStats } from "../../types";
import { type LeaveTypeSetting } from "../../services/leaveSettingsService";
import { LeaveFormEmployeeSection } from "./LeaveFormEmployeeSection";
import { LeaveFormDatesSection } from "./LeaveFormDatesSection";
import { LeaveFormAttachmentSection } from "./LeaveFormAttachmentSection";
import { LeaveFormActions } from "./LeaveFormActions";
import { LeaveFormShell } from "./LeaveFormShell";
import { LeaveFormBalanceSummary } from "./LeaveFormBalanceSummary";
import { LeaveFormTypeBalances } from "./LeaveFormTypeBalances";
import { findExceededLeaveOption, getLeaveBlockReason, isAttachmentMissing } from "./leaveFormHelpers";
import { toast } from "@/components/Toast";
import { useUiText } from "@/hooks/useUiText";
import { LeaveFormMobileActions } from "./LeaveFormMobileActions";
import { getLeaveTypeDisplay, stripKhmerParenthetical } from "../../utils/leaveDisplayUtils";
import type { LeaveBalance } from "../../utils/leaveBalance";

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
  getLeaveBalance: (employeeId: string, year?: number, type?: string) => LeaveBalance;
  remainingAfterLeave: number | string;
  isOverBalance: boolean;
  activeLeaveTypes: LeaveTypeSetting[];
  activeTypeCfg: any;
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
  getLeaveBalance,
  remainingAfterLeave,
  isOverBalance,
  activeLeaveTypes,
  activeTypeCfg,
  fileInputRef,
  isDragOver,
  setIsDragOver,
  handleFileChange,
  handleFileDrop,
  handleRemoveAttachment,
  submitting,
  handleExportSlip,
}: Readonly<DirectCreateLeaveFormProps>) {
  const $ui = useUiText();
  const balanceYear = new Date(formData.start_date || Date.now()).getFullYear();
  const annualBalance = selectedEmployee ? getLeaveBalance(selectedEmployee.id, balanceYear) : null;
  const selectedType = formData.leave_type;
  const typeBalance =
    selectedEmployee && selectedType ? getLeaveBalance(selectedEmployee.id, balanceYear, selectedType) : null;
  const typeLabel =
    stripKhmerParenthetical(activeTypeCfg.label || "") || getLeaveTypeDisplay(selectedType).fullName;
  const handleFormSubmit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    const blockReason = getLeaveBlockReason(selectedType, activeTypeCfg.excludedContractTypes, selectedEmployee, annualBalance);
    if (blockReason) {
      event.preventDefault();
      toast.error($ui(blockReason, { value0: $ui(typeLabel) }));
      return;
    }
    const exceededOption = findExceededLeaveOption(activeTypeCfg.leaveOptions, formData.category_law, requestedDays);
    if (exceededOption) {
      event.preventDefault();
      toast.error($ui("{{value0}} allows up to {{value1}} day(s). You requested {{value2}} day(s).", {
        value0: formData.category_law || exceededOption.name,
        value1: exceededOption.days,
        value2: requestedDays,
      }));
      return;
    }
    if (isAttachmentMissing(formData, activeTypeCfg.requiresUpload)) {
      event.preventDefault();
      toast.error($ui("Please attach a supporting file"));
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
  const toDayCount = (value: number | string | undefined | null) => {
    if (value === "No limit" || value === "Unlimited" || value === undefined || value === null) return 0;
    const num = Number(value);
    return Number.isFinite(num) ? num : 0;
  };

  return (
    <LeaveFormShell
      onBack={onBack}
      onSubmit={handleFormSubmit}
      isSuperAdmin={isSuperAdmin}
      formMode={formMode}
      isEmbedded={isEmbedded}
      detailHeader
      pageClassName="create-leave-page"
      hideMobileDrawerTab
    >
      <div className="create-leave-page-content space-y-3">
        <div className="create-leave-sections space-y-3">
      <LeaveFormEmployeeSection
        selectedEmployee={selectedEmployee}
        workStatus={annualBalance?.workStatus}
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
        requestedDays={requestedDays}
        annualPreview={annualPreview}
        showDeductionPeriod={showDeductionPeriod}
        setShowDeductionPeriod={setShowDeductionPeriod}
        remainingAfterLeave={remainingAfterLeave}
        isOverBalance={isOverBalance}
        leaveTypes={activeLeaveTypes}
        activeTypeCfg={activeTypeCfg}
        selectedEmployee={selectedEmployee}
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
