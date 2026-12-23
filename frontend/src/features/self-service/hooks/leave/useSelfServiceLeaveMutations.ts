import { useState, useCallback, useRef } from "react";
import {
  annualLeaveInput,
  calculateAnnualLeave,
  cancelLeaveRequest,
  createInitialLeaveForm,
  createLeaveRequest,
  followsWorkSchedule,
  getLeaveTypeSlug,
  type Employee,
  type LeaveFormData,
  type LeaveRequest,
  type LeaveTypeBalanceStats,
} from "@/features/leave-holidays";
import { logActivity } from "@/lib/audit";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { asResult } from "@/shared/api/recordLookups";
import {
  buildFullLeaveReason,
  isDirectHrApprover,
  notifySubmittedLeave,
  resolveSelfServiceLeaveAttachments,
  validateSelfServiceLeaveSubmission,
} from "./selfServiceLeaveSubmit";

interface UseSelfServiceLeaveMutationsProps {
  employeeId: string;
  formData: LeaveFormData;
  setFormData: React.Dispatch<React.SetStateAction<LeaveFormData>>;
  getLeaveTypeStats: (empId: string, type: string) => LeaveTypeBalanceStats;
  requests: LeaveRequest[];
  currentEmployee: Employee | null;
  fetchLeave: () => Promise<void>;
  showToast: (type: "success" | "error" | "info", message: string) => void;
  isSuperAdmin?: boolean;
  isBranchAdmin?: boolean;
}

export function useSelfServiceLeaveMutations({
  employeeId,
  formData,
  setFormData,
  getLeaveTypeStats,
  requests,
  currentEmployee,
  fetchLeave,
  showToast,
  isSuperAdmin = false,
  isBranchAdmin = false,
}: UseSelfServiceLeaveMutationsProps) {
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const handleSubmit = useCallback(
    async (e: React.SubmitEvent<HTMLFormElement>, onSuccess: () => void) => {
      e.preventDefault();
      if (submittingRef.current) return;

      const submission = { employeeId, formData, requests, getLeaveTypeStats, isSuperAdmin };
      let validation = validateSelfServiceLeaveSubmission(submission);
      if (validation.error) {
        showToast("error", validation.error);
        return;
      }

      submittingRef.current = true;
      setSubmitting(true);
      try {
        const hasNewFiles = Boolean(formData.attachment_files?.length || formData.attachment_file);
        if (hasNewFiles && followsWorkSchedule(formData.leave_type)) {
          const { days } = await calculateAnnualLeave(employeeId, formData);
          validation = validateSelfServiceLeaveSubmission({ ...submission, scheduledDays: days });
          if (validation.error) {
            showToast("error", validation.error);
            return;
          }
        }

        const attachments = await resolveSelfServiceLeaveAttachments(formData);
        if (attachments.errorMessage) {
          showToast("error", attachments.errorMessage);
          return;
        }

        const fullReason = buildFullLeaveReason(formData, validation.cleanReason, attachments.urls);
        const { data: newRow, error } = await asResult(
          createLeaveRequest({
            employee_id: employeeId,
            leave_type: formData.leave_type,
            start_date: formData.start_date,
            end_date: formData.end_date,
            days: validation.days,
            ...(getLeaveTypeSlug(formData.leave_type) === "annual" ? annualLeaveInput(employeeId, formData) : {}),
            reason: fullReason,
            status: "pending",
          })
        );
        if (error) throw error;

        const actorName = currentEmployee ? formatKhmerFullName(currentEmployee) : "Employee";
        const actorRole = currentEmployee?.role || "Employee";
        logActivity({
          module: "leave",
          action: "created",
          entityType: "leave_request",
          entityId: newRow?.id,
          actorName,
          actorRole,
          description: `Self-requested ${formData.leave_type} leave (${newRow?.days ?? validation.days} days) from ${formData.start_date} to ${formData.end_date}`,
        });

        void notifySubmittedLeave({
          requestId: newRow?.id,
          formData,
          days: Number(newRow?.days ?? validation.days),
          fullReason,
          currentEmployee,
          actorName,
          isDirectHr: isDirectHrApprover(currentEmployee, isSuperAdmin, isBranchAdmin),
        });

        showToast("success", "Leave request submitted successfully!");
        setFormData({ ...createInitialLeaveForm(), employee_id: employeeId });
        onSuccess();
        await fetchLeave();
      } catch (err: any) {
        console.error("Error submitting leave request:", err);
        showToast("error", err?.message || "Failed to submit leave request.");
      } finally {
        submittingRef.current = false;
        setSubmitting(false);
      }
    },
    [
      employeeId,
      formData,
      setFormData,
      getLeaveTypeStats,
      requests,
      currentEmployee,
      fetchLeave,
      showToast,
      isSuperAdmin,
      isBranchAdmin,
    ]
  );

  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const handleCancelRequest = useCallback(
    async (request: LeaveRequest, reason?: string) => {
      if (!request?.id) return;
      setCancellingId(request.id);
      try {
        const { error } = await asResult(cancelLeaveRequest(request.id, reason?.trim() || ""));

        if (error) throw error;

        showToast("success", "Leave request cancelled successfully.");
        await fetchLeave();
      } catch (err: any) {
        console.error("Error cancelling leave request:", err);
        showToast("error", err?.message || "Failed to cancel leave request.");
      } finally {
        setCancellingId(null);
      }
    },
    [fetchLeave, showToast]
  );

  return {
    submitting,
    cancellingId,
    handleSubmit,
    handleCancelRequest,
  };
}
