import { useState, useCallback, useRef } from "react";
import { annualLeaveInput, calculateAnnualLeave, createLeaveRequest } from "../services/leaveRequestService";
import { notifyNewLeaveRequest } from "../services/leaveNotificationService";
import { uploadMediaToS3 } from "@/lib/s3-storage";
import type { LeaveRequest, Employee, LeaveFormData, LeaveTypePolicy } from "../types";
import { createInitialLeaveForm } from "../constants";
import { calculateDays, rangesOverlap } from "../dateUtils";
import { formatDMY } from "../utils/leaveDisplayUtils";
import { followsWorkSchedule, getLeaveTypeSlug, isContractTypeExcluded, resolveLeaveTypePolicyConfig } from "../services/leaveSettingsService";
import { useLeaveApprovalDecision } from "./useLeaveApprovalDecision";

interface UseLeaveMutationsProps {
  requests: LeaveRequest[];
  setRequests?: React.Dispatch<React.SetStateAction<LeaveRequest[]>>;
  employees: Employee[];
  myEmployee: Employee | null;
  actorName: string;
  actorRole: string;
  canApproveLeave?: boolean;
  isAdmin?: boolean;
  isSuperAdmin?: boolean;
  isBranchAdmin?: boolean;
  hasRoleApprovalAccess?: boolean;
  hasManagerEndorseAccess?: boolean;
  hasBuAdminEndorseAccess?: boolean;
  isHrReviewer?: boolean;
  leaveTypePolicies?: LeaveTypePolicy[];
  getRemaining: (employeeId: string, type: string, asOfDate?: string) => number | null;
  loadData: (isSilent?: boolean) => Promise<void>;
  setToast: (toast: { type: "success" | "error" | "info"; message: string } | null) => void;
}

function validateLeaveForm(formData: LeaveFormData, targetEmpId: string | undefined): string | null {
  if (!targetEmpId) return "Please select an employee";
  if (!formData.leave_type) return "Please select a leave type";
  if (!formData.start_date || !formData.end_date) return "Please select start and end dates";
  if (new Date(formData.end_date) < new Date(formData.start_date)) return "End date cannot be before start date";
  if (!(formData.reason || "").trim()) return "Please provide a reason for this leave request.";
  return null;
}

function collectExistingUrls(formData: LeaveFormData): string[] {
  const urls: string[] = [];
  if (formData.attachment_url) urls.push(formData.attachment_url);
  for (const url of formData.attachment_urls ?? []) {
    if (url && !urls.includes(url)) urls.push(url);
  }
  return urls;
}

async function uploadLeaveAttachments(
  formData: LeaveFormData,
  employeeId: string | undefined
): Promise<{ urls: string[]; failed: number }> {
  const urls = collectExistingUrls(formData);
  let files: File[] = [];
  if (formData.attachment_files && formData.attachment_files.length > 0) {
    files = formData.attachment_files;
  } else if (formData.attachment_file) {
    files = [formData.attachment_file];
  }

  if (files.length === 0) return { urls, failed: 0 };

  let failed = 0;
  try {
    const results = await Promise.allSettled(
      files.map((file) => uploadMediaToS3(file, { purpose: "leave", ownerId: employeeId }))
    );
    for (const result of results) {
      if (result.status === "fulfilled" && result.value?.url) {
        urls.push(result.value.url);
      } else {
        failed++;
        console.error(
          "Leave attachment upload error:",
          result.status === "rejected" ? result.reason : "No URL"
        );
      }
    }
  } catch (uploadBatchErr) {
    console.error("Leave batch upload error:", uploadBatchErr);
  }
  return { urls, failed };
}

function buildFullReason(cleanReason: string, formData: LeaveFormData, uploadedUrls: string[]): string {
  let fullReason = cleanReason;
  if (formData.category_law) fullReason = `[Category: ${formData.category_law}]\n${fullReason}`;
  if (formData.remark?.trim()) fullReason = `${fullReason}\n\n[Remark: ${formData.remark.trim()}]`;
  if (uploadedUrls.length > 0) {
    const attachmentLines = uploadedUrls.map((url) => `[Attachment: ${url}]`).join("\n");
    fullReason = `${fullReason}\n\n${attachmentLines}`;
  }
  return fullReason;
}

function successMessage(status: "pending" | "recorded"): string {
  if (status === "recorded") return "Leave recorded directly without approval";
  return "Leave request submitted successfully for approval";
}

async function resolveLeaveDays(
  targetEmpId: string,
  formData: LeaveFormData,
  slug: string,
  isSuperAdmin: boolean,
  isDirect: boolean,
  serverDecides: boolean,
  getRemaining: (employeeId: string, type: string, asOfDate?: string) => number | null,
  leaveTypePolicies?: LeaveTypePolicy[]
): Promise<{ days?: number; error?: string }> {
  let days = calculateDays(formData.start_date, formData.end_date);
  const isScheduled = followsWorkSchedule(formData.leave_type);
  if (isScheduled && serverDecides) return { days };
  if (isScheduled) {
    try {
      days = (await calculateAnnualLeave(targetEmpId, formData)).days;
    } catch (error) {
      return { error: (error as Error).message || "Unable to calculate leave." };
    }
  }

  const policy = leaveTypePolicies?.find((p) => getLeaveTypeSlug(p.type) === slug);
  const cfg = resolveLeaveTypePolicyConfig({ code: slug, policy_config: policy?.policy_config });
  const isUnpaid = slug === "unpaid" || Boolean(policy?.is_unpaid);
  if (isSuperAdmin || isDirect || isUnpaid || cfg.allow_negative_balance) return { days };

  const hasFiniteLimit = slug === "annual" || (policy?.default_days !== null && policy?.default_days !== undefined && policy.default_days > 0);
  if (!hasFiniteLimit) return { days };

  const remaining = getRemaining(targetEmpId, formData.leave_type, formData.start_date);
  const deducted = Math.round(days * (policy?.rate ?? 1) * 10) / 10;
  if (remaining !== null && deducted > remaining) {
    return {
      error: `Requested ${deducted} days exceeds remaining ${formData.leave_type} allowance (${remaining} days available).`,
    };
  }
  return { days };
}

function findOverlap(
  requests: LeaveRequest[],
  targetEmpId: string,
  formData: LeaveFormData
): LeaveRequest | undefined {
  return requests.find(
    (request) =>
      request.employee_id === targetEmpId &&
      ["pending", "approved", "recorded"].includes(request.status) &&
      rangesOverlap(formData.start_date, formData.end_date, request.start_date, request.end_date)
  );
}

function isApplicantDirectHr(requester: Employee | null | undefined, isSuperAdmin: boolean): boolean {
  const roleLower = requester?.role?.toLowerCase() || "";
  return Boolean(
    isSuperAdmin ||
      roleLower.includes("super admin") ||
      roleLower.includes("branch admin") ||
      roleLower.includes("bu admin") ||
      roleLower.includes("be admin")
  );
}

export function useLeaveMutations({
  requests,
  setRequests,
  employees,
  myEmployee,
  actorName,
  actorRole,
  canApproveLeave,
  isAdmin,
  isSuperAdmin: isSuperAdminProp,
  isBranchAdmin,
  hasRoleApprovalAccess,
  hasManagerEndorseAccess,
  hasBuAdminEndorseAccess,
  isHrReviewer,
  leaveTypePolicies,
  getRemaining,
  loadData,
  setToast,
}: UseLeaveMutationsProps) {
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState<LeaveFormData>(() => createInitialLeaveForm());
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [inspectRequest, setInspectRequest] = useState<LeaveRequest | null>(null);

  const isSuperAdmin =
    isSuperAdminProp ||
    actorRole?.toLowerCase().includes("super admin") ||
    actorRole?.toLowerCase().includes("superadmin");

  const decision = useLeaveApprovalDecision({
    actorName,
    actorRole,
    myEmployeeId: myEmployee?.id,
    myDepartment: myEmployee?.department,
    canApproveLeave,
    isAdmin,
    isSuperAdmin,
    isBranchAdmin,
    hasRoleApprovalAccess,
    hasManagerEndorseAccess,
    hasBuAdminEndorseAccess,
    isHrReviewer,
    requests,
    setRequests,
    loadData,
    setToast,
  });

  const handleSubmitRequest = useCallback(
    async (e: React.SubmitEvent<HTMLFormElement>, options?: { isDirectCreate?: boolean }) => {
      e.preventDefault();
      if (submittingRef.current) return;

      const isDirect = Boolean(options?.isDirectCreate);
      const targetEmpId = formData.employee_id || myEmployee?.id;
      const validationError = validateLeaveForm(formData, targetEmpId);
      if (validationError) {
        setToast({ type: "error", message: validationError });
        return;
      }
      if (!targetEmpId) return;

      const overlap = findOverlap(requests, targetEmpId, formData);
      if (overlap) {
        setToast({
          type: "error",
          message: `Dates overlap with an existing ${overlap.status} request (${formatDMY(overlap.start_date)} to ${formatDMY(overlap.end_date)}).`,
        });
        return;
      }

      const leaveType = formData.leave_type;
      const startDate = formData.start_date;
      const endDate = formData.end_date;
      const slug = getLeaveTypeSlug(formData.leave_type);
      const requester = employees.find((employee) => employee.id === targetEmpId) || myEmployee;
      const matchedPolicy = leaveTypePolicies?.find((p) => getLeaveTypeSlug(p.type) === slug);
      if (isContractTypeExcluded(matchedPolicy?.excluded_contract_types, requester)) {
        const typeLabel = matchedPolicy?.name || formData.leave_type;
        setToast({
          type: "error",
          message: `${typeLabel} is not available for this contract type (${requester?.contract_type || requester?.employment_type || "restricted"}).`,
        });
        return;
      }

      submittingRef.current = true;
      setSubmitting(true);
      try {
        const hasNewFiles = Boolean(formData.attachment_files?.length || formData.attachment_file);
        const dayResult = await resolveLeaveDays(targetEmpId, formData, slug, isSuperAdmin, isDirect, !hasNewFiles, getRemaining, leaveTypePolicies);
        if (dayResult.error || dayResult.days === undefined) {
          setToast({ type: "error", message: dayResult.error || "Unable to calculate leave days." });
          return;
        }
        const days = dayResult.days;

        const { urls, failed } = await uploadLeaveAttachments(formData, targetEmpId || undefined);
        if (failed > 0) {
          setToast({
            type: "error",
            message: `Failed to upload ${failed} attachment(s). Please try again or remove the failed file.`,
          });
          return;
        }

        const fullReason = buildFullReason((formData.reason || "").trim(), formData, urls);
        const isGlobalSuperAdmin = Boolean(isSuperAdmin && !isBranchAdmin);
        const newStatus: "recorded" | "pending" =
          isDirect && targetEmpId !== myEmployee?.id && isGlobalSuperAdmin
            ? "recorded"
            : "pending";
        const data = await createLeaveRequest({
          employee_id: targetEmpId,
          leave_type: formData.leave_type,
          start_date: formData.start_date,
          end_date: formData.end_date,
          days,
          ...(slug === "annual" ? annualLeaveInput(targetEmpId, formData) : {}),
          reason: fullReason,
          status: newStatus,
        });

        setToast({
          type: "success",
          message: successMessage(newStatus),
        });
        setShowForm(false);
        setFormData(createInitialLeaveForm());

        const isSelfSubmission = targetEmpId === myEmployee?.id;
        await Promise.allSettled([
          loadData(true),
          notifyNewLeaveRequest({
            request: {
              id: data?.id,
              leave_type: leaveType,
              days: Number(data?.days ?? days),
              start_date: startDate,
              end_date: endDate,
              reason: fullReason,
            },
            requester,
            actorName,
            isDirectHr: isApplicantDirectHr(requester, isSelfSubmission && isSuperAdmin),
            approversNotifiedByServer: newStatus === "pending",
          }).catch((notifyErr) => {
            console.warn("Notification error after leave creation:", notifyErr);
          }),
        ]);
      } catch (err: any) {
        setToast({ type: "error", message: err?.message || "Failed to submit request" });
      } finally {
        submittingRef.current = false;
        setSubmitting(false);
      }
    },
    [formData, myEmployee, employees, requests, actorName, isSuperAdmin, isBranchAdmin, leaveTypePolicies, getRemaining, loadData, setToast]
  );

  return {
    showForm, setShowForm, formData, setFormData, submitting,
    handleSubmitRequest, ...decision, inspectRequest, setInspectRequest,
  };
}
