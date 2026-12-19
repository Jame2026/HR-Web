import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { SearchableSelect } from "@/components/SearchableSelect";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";
import { useUiText } from "@/hooks/useUiText";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { useCreateOvertime } from "../../hooks/useCreateOvertime";
import { getAttendanceEmployeeName } from "../../utils/employeeNameUtils";
import type { CreateOvertimeFormProps } from "./CreateOvertimeForm";
import { OvertimeApprovalSection } from "./OvertimeApprovalSection";
import { LeaveFormShell } from "@/features/leave-holidays/leave/components/form/LeaveFormShell";
import { LeaveFormSection } from "@/features/leave-holidays/leave/components/form/LeaveFormSection";
import { LeaveEmployeeDetailsCard } from "@/features/leave-holidays/leave/components/form/LeaveEmployeeDetailsCard";
import { LeaveEmployeeAutocomplete } from "@/features/leave-holidays/leave/components/form/LeaveEmployeeAutocomplete";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";
import { Button } from "@/shared/components/ui/button";
import { ApprovalPreview } from "@/features/system-admin-audit/approval-flows/ApprovalPreview";
import type { ApprovalPreviewData } from "@/features/system-admin-audit/approval-flows/api";
import { useBranchScope } from "@/context/BranchContext";

const titles = { direct: "Create new overtime", request: "Create Overtime Request", request_for: "Create Overtime Request For" };
const shellModes = { direct: "direct_create", request: "self", request_for: "for_employee" } as const;
const control = "w-full min-w-0 rounded-[6px] border border-slate-200 bg-white px-3.5 py-2 text-sm text-foreground focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7] dark:border-border dark:bg-background";
const hours = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"));
const minutes = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"));

function Row({ id, label, required = true, children }: Readonly<{
  id: string; label: string; required?: boolean; children: ReactNode;
}>) {
  return (
    <FieldRow htmlFor={id} label={label} required={required}>
      <div className="w-full max-w-md">{children}</div>
    </FieldRow>
  );
}

function TimeRow({ label, hour, minute, period, setHour, setMinute, setPeriod }: Readonly<{
  label: string; hour: string; minute: string; period: "AM" | "PM";
  setHour: (hour: string) => void; setMinute: (minute: string) => void;
  setPeriod: (period: "AM" | "PM") => void;
}>) {
  const id = useId();
  const ui = useUiText();
  const style = "h-9 w-14 cursor-pointer appearance-none rounded-[6px] border border-slate-200 bg-card !px-1 text-center text-sm dark:border-border";
  return (
    <Row id={id} label={label}>
      <div className="flex items-center gap-1">
        <select id={id} aria-label={label + " " + ui("Hour")} className={style} value={hour} onChange={e => setHour(e.target.value)}>
          {hours.map(value => <option key={value}>{value}</option>)}
        </select>
        <span aria-hidden="true">:</span>
        <select aria-label={label + " " + ui("Minute")} className={style} value={minute} onChange={e => setMinute(e.target.value)}>
          {minutes.map(value => <option key={value}>{value}</option>)}
        </select>
        <select aria-label={label + " AM/PM"} className={style} value={period} onChange={e => setPeriod(e.target.value === "AM" ? "AM" : "PM")}>
          <option>AM</option><option>PM</option>
        </select>
      </div>
    </Row>
  );
}

function DateRow({ label, value, onChange, min }: Readonly<{
  label: string; value: string; onChange: (date: string) => void; min?: string;
}>) {
  const id = useId();
  return (
    <Row id={id} label={label}>
      <div className="relative [&_button]:right-0 [&_button]:h-full [&_button]:w-11 [&_button_i]:hidden">
        <DatePickerDMY id={id} ariaLabel={label} value={value} min={min} onChange={onChange} required className={control + " pr-12"} />
        <span className="pointer-events-none absolute inset-y-0 right-0 grid w-11 place-items-center border-l border-input">
          <AppIcon className="ri-calendar-line size-4" />
        </span>
      </div>
    </Row>
  );
}

function Attachment({ file, change }: Readonly<{ file: File | null; change: (file: File | null) => void }>) {
  const ui = useUiText();
  const id = useId();
  return (
    <LeaveFormSection title="ATTACHMENT INFO">
      <FieldRow htmlFor={id} label={ui("Attachment")} className="sm:items-start">
        <div className="flex min-w-0 items-center gap-2">
          <label className="leave-form-attachment-box relative flex min-w-0 flex-1 flex-wrap items-center justify-center gap-2 rounded-[6px] border border-dashed border-slate-300 px-4 py-3 text-xs font-medium focus-within:ring-2 focus-within:ring-primary dark:border-border">
            <input id={id} type="file" className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              onChange={event => {
                const selected = event.target.files?.[0];
                if (selected) change(selected);
                event.target.value = "";
              }} />
            <AppIcon className="ri-upload-line size-4" />
            <span className="truncate">{file?.name ?? ui("Drop file here or")}</span>
            <span className="font-medium text-primary">{ui("Browse")}</span>
          </label>
          {file && <button type="button" aria-label={ui("Remove")} onClick={() => change(null)}><AppIcon className="ri-close-line" /></button>}
        </div>
      </FieldRow>
    </LeaveFormSection>
  );
}

type FormProps = CreateOvertimeFormProps & {
  typeNames: string[];
  requestPage?: boolean;
  placeholder?: ReactNode;
  initialApproval?: ApprovalPreviewData | null;
};

export function DirectOvertimeForm(props: Readonly<FormProps>) {
  const ui = useUiText();
  const { isSuperAdmin } = useBranchScope();
  const id = useId();
  const [approvalOpen, setApprovalOpen] = useState(false);
  const selfRequest = props.formMode === "request";
  const isRequest = selfRequest || props.formMode === "request_for";
  const [readyEmployee, setReadyEmployee] = useState("");
  const form = useCreateOvertime({
    ...props,
    initialEmployeeId: props.initialEmployeeId ?? "",
    initialType: isRequest ? props.typeNames[0] ?? "" : "",
  });
  const submitLabel = isRequest ? "Submit Request" : "Save";
  const employeeDropdown = useRef<HTMLDivElement>(null);
  const { isEmployeeDropdownOpen, setIsEmployeeDropdownOpen, setEmployeeSearchQuery } = form;
  useEffect(() => {
    if (!isEmployeeDropdownOpen) return;
    function closeOutside(event: Event) {
      if (event.target instanceof Node && !employeeDropdown.current?.contains(event.target)) {
        setIsEmployeeDropdownOpen(false);
        setEmployeeSearchQuery("");
      }
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
    };
  }, [isEmployeeDropdownOpen, setIsEmployeeDropdownOpen, setEmployeeSearchQuery]);
  const supervisorName = useMemo(() => {
    const employee = form.selectedEmployee;
    const reference = employee?.reports_to || employee?.line_manager;
    const manager = reference && props.employees.find(person =>
      person.id === reference || person.employee_code === reference || person.biometric_user_id === reference
    );
    return manager ? getAttendanceEmployeeName(manager) : employee?.line_manager || "—";
  }, [form.selectedEmployee, props.employees]);
  const selectProps = {
    placeholder: ui("Search..."),
    buttonClassName: "h-[36px] !rounded-[6px] !text-sm [&_i]:hidden after:border-x-4 after:border-t-4 after:border-x-transparent",
  };
  const validDates = form.fromDate && form.toDate && form.fromDate <= form.toDate;
  const canSave = (!isRequest || readyEmployee === form.employeeId) && form.employeeId && form.overtimeType && validDates && form.calculatedHours > 0 && !form.saving;

  const content = props.placeholder ?? (
    <>
      <div className="create-leave-sections space-y-4">
        <LeaveFormSection title="EMPLOYEE INFO">
          {!selfRequest && (
            <LeaveEmployeeAutocomplete
              selectedEmployee={form.selectedEmployee}
              isEmployeeSelectorEditable={!props.isEmployeeFixed}
              isEmpDropdownOpen={isEmployeeDropdownOpen}
              setIsEmpDropdownOpen={setIsEmployeeDropdownOpen}
              empDropdownRef={employeeDropdown}
              employeeSearch={form.employeeSearchQuery}
              setEmployeeSearch={setEmployeeSearchQuery}
              filteredEmployees={form.filteredEmployees}
              activeEmpId={form.employeeId}
              onSelectEmployee={value => {
                if (value !== form.employeeId) setReadyEmployee("");
                form.setEmployeeId(value);
              }}
            />
          )}
          {form.selectedEmployee && (
            <div className={selfRequest ? undefined : "mt-4"}>
              <LeaveEmployeeDetailsCard selectedEmployee={form.selectedEmployee} supervisorName={supervisorName} />
            </div>
          )}
        </LeaveFormSection>
        <LeaveFormSection title="Overtime Type Info">
          <div className="space-y-3.5">
            <Row id={id + "type"} label={ui("Overtime Type")}>
              <SearchableSelect {...selectProps} id={id + "type"} options={props.typeNames}
                value={form.overtimeType} onChange={form.setOvertimeType} portalled />
            </Row>
            <DateRow label={ui("From Date")} value={form.fromDate} onChange={form.setFromDate} />
            <DateRow label={ui("To Date")} value={form.toDate} onChange={form.setToDate} min={form.fromDate} />
            <TimeRow label={ui("Time In")} hour={form.inHour} minute={form.inMinute} period={form.inPeriod}
              setHour={form.setInHour} setMinute={form.setInMinute} setPeriod={form.setInPeriod} />
            <TimeRow label={ui("Time Out")} hour={form.outHour} minute={form.outMinute} period={form.outPeriod}
              setHour={form.setOutHour} setMinute={form.setOutMinute} setPeriod={form.setOutPeriod} />
            <Row id={id + "break"} label={ui("Allow Break Min")} required={false}>
              <input type="number" min={0} max={1440} id={id + "break"} className={control}
                value={form.breakMinutes} onChange={event => form.setBreakMinutes(Number(event.target.value))} />
            </Row>
            <Row id={id + "period"} label={ui("Overtime Period")}>
              <div className="flex items-center rounded-[6px] border border-input text-sm">
                <output id={id + "period"} className="flex-1 border-r border-input bg-muted px-3 py-2">
                  {validDates ? form.calculatedHours : 0} {ui(form.calculatedHours === 1 ? "Hour" : "Hours")}
                </output>
                <AppIcon className="ri-time-line mx-3 size-4" />
              </div>
            </Row>
            <Row id={id + "reason"} label={ui("Reason")}>
              <textarea id={id + "reason"} required maxLength={2000} rows={2} className={control + " block"}
                placeholder={ui("Reason")} value={form.reason} onChange={event => form.setReason(event.target.value)} />
            </Row>
            <Row id={id + "remark"} label={ui("Remark")} required={false}>
              <textarea id={id + "remark"} maxLength={2000} rows={2} className={control + " block"}
                placeholder={ui("Remark")} value={form.remark} onChange={event => form.setRemark(event.target.value)} />
            </Row>
          </div>
        </LeaveFormSection>
        <Attachment file={form.attachmentFile} change={form.setAttachmentFile} />
        {isRequest && (
          <ApprovalPreview key={form.employeeId} module="overtime" employeeId={form.employeeId}
            initialFlow={props.initialApproval} allowRetry={props.requestPage} onReady={setReadyEmployee}>
            <LeaveFormSection title="APPROVERS INFO">
              <output className="block text-sm text-muted-foreground">
                {ui(form.employeeId
                  ? "No overtime approval flow is assigned. Ask an administrator to assign one in Approval Flows."
                  : "Select an employee to see who will approve this request.")}
              </output>
            </LeaveFormSection>
          </ApprovalPreview>
        )}
        {!isRequest && approvalOpen && <OvertimeApprovalSection formMode="direct" employees={props.employees}
          approvalStatus={form.approvalStatus} setApprovalStatus={form.setApprovalStatus}
          approverEmployeeId={form.approverEmployeeId} setApproverEmployeeId={form.setApproverEmployeeId}
          approvalDate={form.approvalDate} setApprovalDate={form.setApprovalDate}
          rejectionReason={form.rejectionReason} setRejectionReason={form.setRejectionReason} />}
      </div>
      <footer className="flex items-center gap-3 max-md:absolute max-md:inset-x-0 max-md:bottom-0 max-md:z-40 max-md:bg-card/95 max-md:px-4 max-md:pb-3 max-md:pt-2 max-md:backdrop-blur-md md:border-t md:pt-3">
          <div className="flex flex-1 rounded-md bg-primary text-primary-foreground shadow-sm md:flex-none">
            <Button type="submit" size="lg" className="flex-1 px-2 font-semibold max-md:h-[46px] md:min-w-40" disabled={!canSave}>
              <AppIcon className="ri-save-line size-4" />{ui(form.saving ? "Saving..." : submitLabel)}
            </Button>
            {!isRequest && <button type="button" aria-label={ui("Approval Status")} aria-expanded={approvalOpen}
              className="grid w-10 place-items-center border-l border-white/25" onClick={() => setApprovalOpen(open => !open)}>
              <AppIcon className="ri-arrow-down-s-line size-4" />
            </button>}
          </div>
          <Button type="button" size="lg" variant="outline" className="bg-muted font-semibold max-md:order-first max-md:h-[46px] max-md:flex-1 max-md:bg-sky-100 max-md:text-sky-700 md:min-w-[12.5rem]" disabled={form.saving} onClick={props.onBack}>
            <AppIcon className="ri-close-line size-4" />{ui("Discard")}
          </Button>
          {form.approvalStatus !== "pending" && <span className="max-md:absolute max-md:bottom-full bg-card px-2">{ui(form.approvalStatus === "approved" ? "Approved" : "Rejected")}</span>}
      </footer>
    </>
  );

  return (
    <LeaveFormShell
      title={titles[props.formMode ?? "direct"]}
      formMode={shellModes[props.formMode ?? "direct"]} isSuperAdmin={isSuperAdmin}
      detailHeader pageClassName="create-leave-page" hideMobileDrawerTab
      disableEntrance={props.requestPage}
      onBack={() => { if (!form.saving) props.onBack(); }}
      onSubmit={async event => {
        event.preventDefault();
        if (canSave) await form.handleSave();
      }}
    >
      {content}
    </LeaveFormShell>
  );
}
