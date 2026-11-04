import React, { useState, useEffect, useMemo } from "react";
import type { Employee, WorkLocation } from "../../types";
import EmployeeSearchSelect from "@/components/EmployeeSearchSelect";
import { createTimeRequest } from "../../services/timeRequestService";
import { toast } from "@/components/Toast";
import { toYMD } from "@/lib/date";
import { api } from "@/shared/lib/apiClient";
import { useCanCreateTimeRequest } from "../../hooks/useCanCreateTimeRequest";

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
}: CreateTimeRequestModalProps) {
  const canCreateTimeRequest = useCanCreateTimeRequest();
  const [employeeId, setEmployeeId] = useState<string>("");
  const [approverId, setApproverId] = useState<string>("");
  const [date, setDate] = useState<string>(() => toYMD(new Date()));
  const [requestType, setRequestType] = useState<"in" | "out" | "both">("in");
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
<<<<<<< HEAD
    if (isSat && timeOut === "17:00") {
      setTimeOut("12:00");
    } else if (!isSat && timeOut === "12:00") {
      setTimeOut("17:00");
    }
  }, [date, timeOut]);
=======
    setTimeOut((current) => {
      if (isSat && current === "17:00") return "12:00";
      if (!isSat && current === "12:00") return "17:00";
      return current;
    });
  }, [date]);
>>>>>>> c1e7d4fb (fix code)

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!canCreateTimeRequest) {
      toast("Access Denied", "Employees cannot create Time Requests. Please contact HR.", "error");
      return;
    }

    if (!employeeId) {
      toast("Validation Error", "Please select an employee for the time request", "error");
      return;
    }

    if (!approverId) {
      toast("Validation Error", "Please assign a supervisor or manager to confirm this request", "error");
      return;
    }

    if (employeeId === approverId) {
      toast("Validation Error", "The employee cannot approve their own time request", "error");
      return;
    }

    const finalReason = selectedReasonPreset === "Other"
      ? (customReason.trim() || "Manual adjustment requested by HR")
      : (customReason.trim() ? `${selectedReasonPreset} - ${customReason.trim()}` : selectedReasonPreset);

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
        "Time Request Submitted",
        `Request created and queued for confirmation by ${approverLabel}.`,
        "success"
      );

      onClose();
      if (onSaved) onSaved();
    } catch (err: any) {
      toast("Failed to Create Request", err.message || "An unexpected error occurred.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/50 backdrop-blur-xs overflow-y-auto"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-xl shadow-2xl border border-gray-100 dark:border-slate-800 overflow-hidden flex flex-col animate-in zoom-in-95 duration-150 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/50">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#253C7D] dark:bg-sky-400" />
              <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-slate-100">
                Create Time Request (For Employee)
              </h2>
            </div>
            <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">
              Submit an attendance punch request on behalf of staff for supervisor confirmation.
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-600 dark:hover:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto max-h-[calc(85vh-130px)]">
          {/* Section 1: Employee */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-700 dark:text-slate-300 flex items-center justify-between">
              <span>Select Employee <span className="text-rose-500">*</span></span>
              <span className="text-[11px] font-normal text-gray-400">Who is this request for?</span>
            </label>
            <EmployeeSearchSelect
              employees={employees}
              value={employeeId}
              onChange={setEmployeeId}
              placeholder="Search employee by name, ID, department..."
            />
          </div>

          {/* Section 2: Assigned Approver (Supervisor) */}
          <div className="space-y-1.5 bg-blue-50/50 dark:bg-sky-950/20 p-3.5 rounded-2xl border border-blue-100/80 dark:border-sky-900/40">
            <label className="text-xs font-bold text-blue-900 dark:text-sky-300 flex items-center gap-1.5">
              <i className="ri-shield-user-line text-sm" />
              <span>Assigned Approver (Supervisor / Manager) <span className="text-rose-500">*</span></span>
            </label>
            <EmployeeSearchSelect
              employees={potentialApprovers}
              value={approverId}
              onChange={setApproverId}
              placeholder="Select supervisor who must confirm this punch..."
              excludeIds={employeeId ? [employeeId] : []}
            />
            <p className="text-[11px] text-blue-700/80 dark:text-sky-400/80 flex items-center gap-1 mt-1">
              <i className="ri-information-line text-xs shrink-0" />
              <span>
                Auto-assigned from employee's supervisor. <strong>The employee cannot self-approve.</strong>
              </span>
            </p>
          </div>

          {/* Section 3: Date & Punch Type */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-700 dark:text-slate-300">
                Adjustment Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-gray-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#253C7D]/20 dark:focus:ring-sky-500/20"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-700 dark:text-slate-300">
                Request Punch Type <span className="text-rose-500">*</span>
              </label>
              <select
                value={requestType}
                onChange={(e) => setRequestType(e.target.value as any)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-gray-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#253C7D]/20 dark:focus:ring-sky-500/20"
              >
                <option value="in">Clock In (Time In Only)</option>
                <option value="out">Clock Out (Time Out Only)</option>
                <option value="both">Both (Clock In &amp; Out)</option>
              </select>
            </div>
          </div>

          {/* Section 4: Punch Times */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(requestType === "in" || requestType === "both") && (
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-700 dark:text-slate-300 flex items-center gap-1">
                  <i className="ri-login-box-line text-emerald-600 text-sm" />
                  <span>Requested Clock In Time <span className="text-rose-500">*</span></span>
                </label>
                <input
                  type="time"
                  required
                  value={timeIn}
                  onChange={(e) => setTimeIn(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-gray-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#253C7D]/20 dark:focus:ring-sky-500/20"
                />
              </div>
            )}

            {(requestType === "out" || requestType === "both") && (
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-700 dark:text-slate-300 flex items-center gap-1">
                  <i className="ri-logout-box-line text-blue-600 text-sm" />
                  <span>Requested Clock Out Time <span className="text-rose-500">*</span></span>
                </label>
                <input
                  type="time"
                  required
                  value={timeOut}
                  onChange={(e) => setTimeOut(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-gray-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#253C7D]/20 dark:focus:ring-sky-500/20"
                />
              </div>
            )}
          </div>

          {/* Section 5: Work Location */}
          {workLocations.length > 0 && (
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-700 dark:text-slate-300">
                Work Location / Branch Site
              </label>
              <select
                value={locationId}
                onChange={(e) => setLocationId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-gray-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#253C7D]/20 dark:focus:ring-sky-500/20"
              >
                <option value="">Default Branch Site</option>
                {workLocations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name} {loc.is_default ? "(Default)" : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Section 6: Reason & Justification */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-700 dark:text-slate-300">
              Reason Preset <span className="text-rose-500">*</span>
            </label>
            <select
              value={selectedReasonPreset}
              onChange={(e) => setSelectedReasonPreset(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-gray-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#253C7D]/20 dark:focus:ring-sky-500/20"
            >
              {COMMON_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-700 dark:text-slate-300">
              Detailed Reason / Justification
            </label>
            <textarea
              rows={2}
              value={customReason}
              onChange={(e) => setCustomReason(e.target.value)}
              placeholder="Add specific detail or context for the supervisor..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-gray-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#253C7D]/20 dark:focus:ring-sky-500/20 resize-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-700 dark:text-slate-300">
              Internal HR Remark (Optional)
            </label>
            <input
              type="text"
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              placeholder="e.g. Approved verbal request from branch head"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-gray-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#253C7D]/20 dark:focus:ring-sky-500/20"
            />
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-gray-100 dark:border-slate-800 flex items-center justify-end gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !employeeId || !approverId}
              className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#253C7D] hover:bg-[#1a2d61] dark:bg-sky-600 dark:hover:bg-sky-500 shadow-md shadow-[#253C7D]/20 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {submitting ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Submitting...</span>
                </>
              ) : (
                <>
                  <i className="ri-send-plane-fill text-sm" />
                  <span>Submit for Supervisor Approval</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
