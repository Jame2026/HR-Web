import React from "react";
import type { Employee, LeaveFormData, LeaveTypeBalanceStats } from "../../types";
import { type LeaveTypeSetting } from "../../services/leaveSettingsService";
import { LeaveFormHeader } from "./LeaveFormHeader";
import { LeaveFormEmployeeSection } from "./LeaveFormEmployeeSection";
import { LeaveFormDatesSection } from "./LeaveFormDatesSection";
import { LeaveFormAttachmentSection } from "./LeaveFormAttachmentSection";
import { LeaveFormActions } from "./LeaveFormActions";

interface DirectCreateLeaveFormProps {
  onBack: () => void;
  isSuperAdmin: boolean;
  formMode: "self" | "for_employee" | "direct_create";
  isEmbedded?: boolean;
  onSubmit: (e: React.FormEvent) => Promise<void>;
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
}: DirectCreateLeaveFormProps) {
  return (
    <div className={isEmbedded ? "w-full font-sans pb-6" : "min-h-screen bg-[#f8fafc] dark:bg-slate-950 p-2 sm:p-5 font-sans"}>
      <div className="max-w-7xl mx-auto bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl p-3 sm:p-6 shadow-xs">
        <LeaveFormHeader
          onBack={onBack}
          isSuperAdmin={isSuperAdmin}
          formMode={formMode}
        />

        <form onSubmit={onSubmit} className="space-y-4 pt-1">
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
          />

          <LeaveFormDatesSection
            formData={formData}
            setFormData={setFormData}
            requestedDays={requestedDays}
            annualPreview={annualPreview}
            showDeductionPeriod={showDeductionPeriod}
            setShowDeductionPeriod={setShowDeductionPeriod}
            currentStats={currentStats}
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

          <div className="pt-2">
            <LeaveFormActions
              submitting={submitting}
              isSuperAdmin={isSuperAdmin}
              formMode={formMode}
              onExportSlip={handleExportSlip}
              onBack={onBack}
            />
          </div>
        </form>
      </div>
    </div>
  );
}
