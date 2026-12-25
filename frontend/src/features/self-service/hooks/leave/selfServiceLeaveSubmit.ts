import {
  calculateDays,
  formatDMY,
  getLeaveTypeSlug,
  notifyNewLeaveRequest,
  rangesOverlap,
  type Employee,
  type LeaveFormData,
  type LeaveRequest,
  type LeaveTypeBalanceStats,
} from "@/features/leave-holidays";
import { uploadMediaToS3 } from "@/lib/s3-storage";

const DIRECT_HR_ROLES = ["super admin", "superadmin", "branch admin", "bu admin", "be admin"];

export interface LeaveSubmissionValidationResult {
  error: string | null;
  cleanReason: string;
  days: number;
}

interface ValidateLeaveSubmissionParams {
  employeeId: string;
  formData: LeaveFormData;
  requests: LeaveRequest[];
  getLeaveTypeStats: (empId: string, type: string) => LeaveTypeBalanceStats;
  isSuperAdmin: boolean;
  scheduledDays?: number;
}

function getAnnualBalanceError(
  formData: LeaveFormData,
  days: number,
  employeeId: string,
  getLeaveTypeStats: (empId: string, type: string) => LeaveTypeBalanceStats,
  isSuperAdmin: boolean
): string | null {
  if (getLeaveTypeSlug(formData.leave_type) !== "annual" || isSuperAdmin) {
    return null;
  }
  const stats = getLeaveTypeStats(employeeId, "annual");
  const numAvailable = typeof stats.available === "number" ? stats.available : 999;
  if (typeof stats.balance === "number" && stats.balance > 0 && days > numAvailable) {
    return `Requested ${days} days exceeds remaining Annual Leave allowance (${stats.available} days available).`;
  }
  return null;
}

function isActiveOverlap(request: LeaveRequest, startDate: string, endDate: string): boolean {
  const isOpenStatus = request.status === "pending" || request.status === "approved";
  return isOpenStatus && rangesOverlap(startDate, endDate, request.start_date, request.end_date);
}

/** Validate dates, reason, annual allowance, and overlapping requests before submitting leave. */
export function validateSelfServiceLeaveSubmission({
  employeeId,
  formData,
  requests,
  getLeaveTypeStats,
  isSuperAdmin,
  scheduledDays,
}: ValidateLeaveSubmissionParams): LeaveSubmissionValidationResult {
  if (!formData.start_date || !formData.end_date) {
    return { error: "Please select start and end dates.", cleanReason: "", days: 0 };
  }
  if (new Date(formData.end_date) < new Date(formData.start_date)) {
    return { error: "End date must be on or after start date.", cleanReason: "", days: 0 };
  }
  const cleanReason = (formData.reason || "").trim();
  if (!cleanReason) {
    return { error: "Please provide a reason for taking leave.", cleanReason: "", days: 0 };
  }

  const days = scheduledDays ?? calculateDays(formData.start_date, formData.end_date);
  const balanceError = scheduledDays === undefined
    ? null
    : getAnnualBalanceError(formData, days, employeeId, getLeaveTypeStats, isSuperAdmin);
  if (balanceError) {
    return { error: balanceError, cleanReason: "", days: 0 };
  }

  const conflict = requests.find((r) => isActiveOverlap(r, formData.start_date, formData.end_date));
  if (conflict) {
    return {
      error: `Dates overlap an existing ${conflict.status} request (${formatDMY(conflict.start_date)} → ${formatDMY(conflict.end_date)}).`,
      cleanReason: "",
      days: 0,
    };
  }

  return { error: null, cleanReason, days };
}

function collectFilesToUpload(formData: LeaveFormData): File[] {
  if (formData.attachment_files && formData.attachment_files.length > 0) {
    return formData.attachment_files;
  }
  return formData.attachment_file ? [formData.attachment_file] : [];
}

function collectExistingAttachmentUrls(formData: LeaveFormData): string[] {
  const urls: string[] = [];
  if (formData.attachment_url) {
    urls.push(formData.attachment_url);
  }
  for (const url of formData.attachment_urls ?? []) {
    if (url && !urls.includes(url)) {
      urls.push(url);
    }
  }
  return urls;
}

function readUploadedUrl(res: PromiseSettledResult<{ url?: string } | null | undefined>): string | null {
  if (res.status === "fulfilled" && res.value?.url) {
    return res.value.url;
  }
  const failureReason = res.status === "rejected" ? res.reason : "No URL";
  console.error("Leave attachment upload error:", failureReason);
  return null;
}

/** Upload pending attachment files and merge them with existing attachment URLs. */
export async function resolveSelfServiceLeaveAttachments(
  formData: LeaveFormData
): Promise<{ urls: string[]; errorMessage: string | null }> {
  const uploadedUrls = collectExistingAttachmentUrls(formData);
  const filesToUpload = collectFilesToUpload(formData);
  if (filesToUpload.length === 0) {
    return { urls: uploadedUrls, errorMessage: null };
  }

  const uploadResults = await Promise.allSettled(
    filesToUpload.map((file) => uploadMediaToS3(file, { purpose: "leave", ownerId: formData.employee_id || undefined }))
  );
  let failedUploads = 0;
  for (const res of uploadResults) {
    const url = readUploadedUrl(res);
    if (url) {
      uploadedUrls.push(url);
    } else {
      failedUploads++;
    }
  }

  if (failedUploads > 0) {
    return {
      urls: uploadedUrls,
      errorMessage: `Failed to upload ${failedUploads} attachment(s). Please try again or remove the failed file.`,
    };
  }
  return { urls: uploadedUrls, errorMessage: null };
}

/** Assemble structured leave request reason text including condition, category, remark, and attachment lines. */
export function buildFullLeaveReason(
  formData: LeaveFormData,
  cleanReason: string,
  uploadedUrls: string[]
): string {
  let fullReason = cleanReason;
  if (formData.category_law) {
    fullReason = `[Category: ${formData.category_law}]\n${fullReason}`;
  }
  if (formData.remark?.trim()) {
    fullReason = `${fullReason}\n\n[Remark: ${formData.remark.trim()}]`;
  }
  if (uploadedUrls.length > 0) {
    const attachmentLines = uploadedUrls.map((u) => `[Attachment: ${u}]`).join("\n");
    fullReason = `${fullReason}\n\n${attachmentLines}`;
  }
  return fullReason;
}

/** Determine whether the requester holds a direct HR or admin role for leave notifications. */
export function isDirectHrApprover(
  currentEmployee: Employee | null,
  isSuperAdmin: boolean,
  isBranchAdmin: boolean
): boolean {
  if (isSuperAdmin || isBranchAdmin) {
    return true;
  }
  const roleLower = currentEmployee?.role?.toLowerCase() || "";
  return DIRECT_HR_ROLES.some((role) => roleLower.includes(role));
}

/** Send leave submission notification without failing the already-saved request. */
export async function notifySubmittedLeave(params: {
  requestId: string | undefined;
  formData: LeaveFormData;
  days: number;
  fullReason: string;
  currentEmployee: Employee | null;
  actorName: string;
  isDirectHr: boolean;
}): Promise<void> {
  try {
    await notifyNewLeaveRequest({
      request: {
        id: params.requestId,
        leave_type: params.formData.leave_type,
        days: params.days,
        start_date: params.formData.start_date,
        end_date: params.formData.end_date,
        reason: params.fullReason,
      },
      requester: params.currentEmployee,
      actorName: params.actorName,
      isDirectHr: params.isDirectHr,
      approversNotifiedByServer: true,
    });
  } catch (notifyErr) {
    console.warn("Notification error (leave request was saved):", notifyErr);
  }
}
