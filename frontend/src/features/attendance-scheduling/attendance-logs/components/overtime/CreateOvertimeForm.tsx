import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { memo, useRef } from "react";
import type { Employee } from "../../types";
import { useCreateOvertime } from "../../hooks/useCreateOvertime";
import { useOvertimeTypes } from "../../hooks/useOvertimeTypes";
import { OvertimeEmployeeSection } from "./OvertimeEmployeeSection";
import { OvertimeTypeInfoSection } from "./OvertimeTypeInfoSection";
import { OvertimeAttachmentSection } from "./OvertimeAttachmentSection";
import { OvertimeSummaryCard } from "./OvertimeSummaryCard";
import { OvertimeApprovalSection } from "./OvertimeApprovalSection";
import { DirectOvertimeForm } from "./DirectOvertimeForm";

export interface CreateOvertimeFormProps {
  onBack: () => void;
  employees: Employee[];
  initialDate?: string;
  initialEmployeeId?: string;
  isEmployeeFixed?: boolean;
  onSaved?: () => Promise<void> | void;
  activeBranchId?: string | null;
  formMode?: "direct" | "request" | "request_for";
}

export const CreateOvertimeForm = memo(function CreateOvertimeForm(props: Readonly<CreateOvertimeFormProps>) {
  const ui = useAppUiText();
  const { types, failed } = useOvertimeTypes();
  if (!types) {
    return (
      <div className="space-y-4 p-5">
        <button type="button" className="rounded-lg border px-4 py-2" onClick={props.onBack}>{ui("Back")}</button>
        <p role="status">{failed ? ui("An unexpected error occurred.") : ui("Loading...")}</p>
      </div>
    );
  }
  const typeNames = types.map(type => type.name);
  if (!props.formMode || props.formMode === "direct") {
    return <DirectOvertimeForm {...props} typeNames={typeNames} />;
  }
  return <OvertimeFormFields {...props} typeNames={typeNames} />;
});

function OvertimeFormFields({
  typeNames,
  onBack,
  employees,
  initialDate,
  initialEmployeeId,
  isEmployeeFixed = false,
  onSaved,
  activeBranchId,
  formMode = "direct",
}: Readonly<CreateOvertimeFormProps & { typeNames: string[] }>) {
  const $ui = useAppUiText();
  const employeeDropdownRef = useRef<HTMLDivElement>(null);

  const {
    setEmployeeId, employeeSearchQuery, setEmployeeSearchQuery,
    isEmployeeDropdownOpen, setIsEmployeeDropdownOpen, selectedEmployee, filteredEmployees,
    overtimeType, setOvertimeType, fromDate, setFromDate, toDate, setToDate,
    inHour, setInHour, inMinute, setInMinute, inPeriod, setInPeriod,
    outHour, setOutHour, outMinute, setOutMinute, outPeriod, setOutPeriod,
    breakMinutes, setBreakMinutes, calculatedHours, reason, setReason,
    remark, setRemark, attachmentFile, setAttachmentFile, saving, handleSave,
    approvalStatus, setApprovalStatus,
    approverEmployeeId, setApproverEmployeeId,
    rejectionReason, setRejectionReason,
    approvalDate, setApprovalDate,
  } = useCreateOvertime({
    initialType: typeNames[0],
    employees, initialDate, initialEmployeeId, isEmployeeFixed, onSaved, onBack, activeBranchId,
  });

  const handleSubmit = (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    handleSave();
  };

  const heading = { direct: "Create New Overtime", request: "Create Overtime Request", request_for: "Create Overtime Request For" }[formMode];
  const modeLabel = { direct: "Direct Entry", request: "Self Request", request_for: "Staff Request" }[formMode];
  const description = { direct: "Log overtime hours, rate multiplier, and approval attachments for staff.", request: "Submit an overtime request for yourself for manager/HR review and approval.", request_for: "Submit an overtime request on behalf of an employee for approval." }[formMode];

  return (
    <div className="attendance-hub min-h-screen bg-[#F8F9FB] dark:bg-slate-950 p-3 sm:p-4 lg:p-5 font-sans">
      <div className="w-full space-y-6">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">
              <span>{$ui("Workforce Operations")}</span>
              <i className="ri-arrow-right-s-line text-xs" />
              <span>{$ui("Attendance & Timesheets")}</span>
              <i className="ri-arrow-right-s-line text-xs" />
              <span className="text-primary dark:text-sky-400 font-bold">{$ui("Overtime")}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight flex items-center gap-2.5">
              {heading}
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary dark:bg-sky-950/60 dark:text-sky-300">
                {$ui(modeLabel)}
              </span>
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">
              {description}
            </p>
          </div>

          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-accent border border-border text-foreground text-xs font-bold rounded-xl shadow-2xs transition-all cursor-pointer self-start sm:self-auto"
          >
            <i className="ri-arrow-left-line text-sm text-primary dark:text-sky-400" />
            <span>{$ui("Back to Hub")}</span>
          </button>
        </div>

        {/* Responsive Grid Form: 8 cols for main form, 4 cols for summary sidebar */}
        <form onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 8 Columns: Form Fields */}
            <div className="lg:col-span-8 space-y-5">
              <OvertimeEmployeeSection
                isEmployeeFixed={isEmployeeFixed}
                selectedEmployee={selectedEmployee}
                isEmployeeDropdownOpen={isEmployeeDropdownOpen}
                setIsEmployeeDropdownOpen={setIsEmployeeDropdownOpen}
                employeeDropdownRef={employeeDropdownRef}
                employeeSearchQuery={employeeSearchQuery}
                setEmployeeSearchQuery={setEmployeeSearchQuery}
                filteredEmployees={filteredEmployees}
                handleSelectEmployee={(id) => {
                  setEmployeeId(id);
                  setIsEmployeeDropdownOpen(false);
                }}
              />

              <OvertimeTypeInfoSection
                typeNames={typeNames}
                overtimeType={overtimeType}
                setOvertimeType={setOvertimeType}
                fromDate={fromDate}
                setFromDate={setFromDate}
                toDate={toDate}
                setToDate={setToDate}
                inHour={inHour}
                setInHour={setInHour}
                inMinute={inMinute}
                setInMinute={setInMinute}
                inPeriod={inPeriod}
                setInPeriod={setInPeriod}
                outHour={outHour}
                setOutHour={setOutHour}
                outMinute={outMinute}
                setOutMinute={setOutMinute}
                outPeriod={outPeriod}
                setOutPeriod={setOutPeriod}
                breakMinutes={breakMinutes}
                setBreakMinutes={setBreakMinutes}
                calculatedHours={calculatedHours}
                reason={reason}
                setReason={setReason}
                remark={remark}
                setRemark={setRemark}
              />

              <OvertimeApprovalSection
                formMode={formMode}
                employees={employees}
                approvalStatus={approvalStatus}
                setApprovalStatus={setApprovalStatus}
                approverEmployeeId={approverEmployeeId}
                setApproverEmployeeId={setApproverEmployeeId}
                rejectionReason={rejectionReason}
                setRejectionReason={setRejectionReason}
                approvalDate={approvalDate}
                setApprovalDate={setApprovalDate}
              />
            </div>

            {/* Right 4 Columns: Summary & Attachment Panel */}
            <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-6">
              <OvertimeSummaryCard
                calculatedHours={calculatedHours}
                overtimeType={overtimeType}
                fromDate={fromDate}
                toDate={toDate}
                inHour={inHour}
                inMinute={inMinute}
                inPeriod={inPeriod}
                outHour={outHour}
                outMinute={outMinute}
                outPeriod={outPeriod}
                breakMinutes={breakMinutes}
                saving={saving}
                formMode={formMode}
                onBack={onBack}
              />

              <OvertimeAttachmentSection
                attachmentFile={attachmentFile}
                setAttachmentFile={setAttachmentFile}
              />
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
