import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import React, { useId, useState, useEffect, useMemo } from "react";
import type { Employee, WorkLocation } from "../../types";
import { createTimeRequest } from "../../services/timeRequestService";
import { toast } from "@/components/Toast";
import { toYMD } from "@/lib/date";
import { api } from "@/shared/lib/apiClient";
import { useCanCreateTimeRequest } from "../../hooks/useCanCreateTimeRequest";
import { CreateTimeRequestDetailsFields, type RequestPunchType } from "./CreateTimeRequestDetailsFields";
import { CreateTimeRequestReasonFields } from "./CreateTimeRequestReasonFields";
import { CreateTimeRequestModalActions, CreateTimeRequestModalHeader } from "./CreateTimeRequestModalChrome";

interface CreateTimeRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  employees: Employee[];
  workLocations: WorkLocation[];
  currentUserId?: string | null;
  actorName?: string;
  actorRole?: string;
  onSaved?: () => void;
}

const COMMON_REASONS = [
  "Forgot to scan fingerprint / biometric",
  "Biometric machine offline / malfunction",
  "On-site client meeting / off-premises work",
  "Card / device lost or damaged",
  "System connectivity error / power outage",
  "Late arrival excused by manager",
  "Early departure with supervisor approval",
  "Other",
];

export function CreateTimeRequestModal({
  isOpen,
  onClose,
  employees,
  workLocations,
  currentUserId,
  actorName = "HR Administrator",
  actorRole = "hr_admin",
  onSaved,
}: Readonly<CreateTimeRequestModalProps>) {
  const $ui = useAppUiText();
  const id = useId();
  const canCreateTimeRequest = useCanCreateTimeRequest();
  const [employeeId, setEmployeeId] = useState<string>("");
  const [approverId, setApproverId] = useState<string>("");
  const [date, setDate] = useState<string>(() => toYMD(new Date()));
  const [requestType, setRequestType] = useState<RequestPunchType>("in");
  const [timeIn, setTimeIn] = useState<string>("08:00");
  const [timeOut, setTimeOut] = useState<string>("17:00");
  const [locationId, setLocationId] = useState<string>("");
  const [selectedReasonPreset, setSelectedReasonPreset] = useState<string>(COMMON_REASONS[0]);
  const [customReason, setCustomReason] = useState<string>("");
  const [remark, setRemark] = useState<string>("");
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Auto-adjust default end time for Saturday half-day (8:00 AM to 12:00 PM) vs Weekday (8:00 AM to 5:00 PM)
  useEffect(() => {
    if (!date) return;
    const isSat = new Date(date + "T00:00:00").getDay() === 6;
    if (isSat && timeOut === "17:00") {
      setTimeOut("12:00");
    } else if (!isSat && timeOut === "12:00") {
      setTimeOut("17:00");
    }
  }, [date, timeOut]);

  // Auto-detect supervisor when employee is chosen
  useEffect(() => {
    if (!employeeId) {
      setApproverId("");
      return;
    }

    const emp = employees.find((e) => e.id === employeeId);
    if (emp?.default_work_location_id) {
      setLocationId(emp.default_work_location_id);
    } else if (workLocations.length > 0) {
      setLocationId(workLocations[0].id);
    }

    // Look up supervisor (reports_to) from employee data or API
    if (emp?.reports_to) {
      setApproverId(emp.reports_to);
    } else {
      api
        .get<Employee>(`/employees/${employeeId}`)
        .then((data) => {
          setApproverId(data?.reports_to || "");
        })
        .catch(() => {
          setApproverId("");
        });
    }
  }, [employeeId, employees, workLocations]);

  // Supervisors / Managers available for approval (exclude the target employee themselves!)
  const potentialApprovers = useMemo(() => {
    return employees.filter((e) => e.id !== employeeId);
  }, [employees, employeeId]);

  if (!isOpen || !canCreateTimeRequest) return null;

  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!canCreateTimeRequest) {
      toast(appUiText("Access Denied"), appUiText("Employees cannot create Time Requests. Please contact HR."), "error");
      return;
    }

    if (!employeeId) {
      toast(appUiText("Validation Error"), appUiText("Please select an employee for the time request"), "error");
      return;
    }

    if (!approverId) {
      toast(appUiText("Validation Error"), appUiText("Please assign a supervisor or manager to confirm this request"), "error");
      return;
    }

    if (employeeId === approverId) {
      toast(appUiText("Validation Error"), appUiText("The employee cannot approve their own time request"), "error");
      return;
    }

    const detailedReason = customReason.trim() ? `${selectedReasonPreset} - ${customReason.trim()}` : selectedReasonPreset;
    const finalReason = selectedReasonPreset === "Other"
      ? (customReason.trim() || "Manual adjustment requested by HR")
      : detailedReason;

    const emp = employees.find((e) => e.id === employeeId);

    setSubmitting(true);
    try {
      await createTimeRequest(
        {
          employee_id: employeeId,
          branch_id: emp?.branch_id || null,
          approver_id: approverId,
          date,
          request_type: requestType,
          requested_time_in: requestType === "in" || requestType === "both" ? `${timeIn}:00` : null,
          requested_time_out: requestType === "out" || requestType === "both" ? `${timeOut}:00` : null,
          work_location_id: locationId || null,
          reason: finalReason,
          remark: remark.trim() || null,
          created_by: currentUserId || null,
        },
        actorName,
        actorRole
      );

      const approverEmp = employees.find((e) => e.id === approverId);
      const approverLabel = approverEmp
        ? `${approverEmp.first_name} ${approverEmp.last_name}`
        : "Supervisor";

      toast(
        appUiText("Time Request Submitted"),
        appUiText("Request created and queued for confirmation by {{value0}}.", { value0: (approverLabel) }),
        "success"
      );

      onClose();
      if (onSaved) onSaved();
    } catch (err: any) {
      toast(appUiText("Failed to Create Request"), err.message || appUiText("An unexpected error occurred."), "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/50 backdrop-blur-xs overflow-y-auto"
    >
      <button type="button" aria-label={$ui("Close time request form")} disabled={submitting} onClick={onClose} className="fixed inset-0" />
      <div
        className="relative bg-white rounded-3xl w-full max-w-xl shadow-2xl border border-border overflow-hidden flex flex-col animate-in zoom-in-95 duration-150 my-auto"
      >
        <CreateTimeRequestModalHeader submitting={submitting} onClose={onClose} />

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto max-h-[calc(85vh-130px)]">
          <CreateTimeRequestDetailsFields
            {...{ id, employees, employeeId, setEmployeeId, potentialApprovers, approverId,
              setApproverId, date, setDate, requestType, setRequestType, timeIn, setTimeIn,
              timeOut, setTimeOut, workLocations, locationId, setLocationId }}
          />

          <CreateTimeRequestReasonFields
            {...{ id, reasons: COMMON_REASONS, selectedReasonPreset, setSelectedReasonPreset,
              customReason, setCustomReason, remark, setRemark }}
          />

          <CreateTimeRequestModalActions {...{ submitting, onClose, employeeId, approverId }} />
        </form>
      </div>
    </div>
  );
}
