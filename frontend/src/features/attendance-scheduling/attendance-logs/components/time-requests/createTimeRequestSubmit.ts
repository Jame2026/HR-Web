import { uiText as appUiText } from "@/i18n/ui-text";
import type { Dispatch, SetStateAction, SubmitEvent } from "react";
import type { Employee } from "../../types";
import { createTimeRequest } from "../../services/timeRequestService";
import { toast } from "@/components/Toast";
import { uploadFileToS3 } from "@/lib/s3-storage";
import { getRequestedPunchRemarks, type TimeRequestRowItem } from "./timeRequestViewUtils";

/**
 * Upload an optional attachment; upload failure currently allows submission without a URL.
 */
async function uploadRequestAttachment(file: File | null, employeeId: string | undefined): Promise<{ attachmentUrl: string | null; attachmentName: string | null }> {
  if (!file) return { attachmentUrl: null, attachmentName: null };
  try {
    const uploaded = await uploadFileToS3(file, { purpose: "attendance", ownerId: employeeId });
    return { attachmentUrl: uploaded.url, attachmentName: file.name };
  } catch (error) {
    console.warn("Attachment upload notice:", error);
    return { attachmentUrl: null, attachmentName: file.name };
  }
}

interface Props {
  autoApprove?: boolean;
  canCreateTimeRequest: boolean; selectedEmployeeId: string; selectedEmployee: Employee | null;
  isSelfRequest: boolean; rows: TimeRequestRowItem[];
  selectedFile: File | null; generalRemark: string; currentUserId?: string | null;
  actorName: string; actorRole: string; setSubmitting: Dispatch<SetStateAction<boolean>>; onSuccess: () => void;
}

type SubmitProps = Readonly<Props>;

/**
 * Validate the draft before the server resolves the approver.
 */
function validateSubmission({ canCreateTimeRequest, selectedEmployeeId, selectedEmployee, isSelfRequest, rows }: SubmitProps): boolean {
  if (!canCreateTimeRequest) {
    toast(appUiText("Access Denied"), "", "error");
    return false;
  }

  if (!selectedEmployeeId || !selectedEmployee) {
    const message = isSelfRequest
      ? "No employee profile is linked to your account. Please contact HR."
      : "Please select an employee.";
    toast(appUiText("Validation Error"), message, "error");
    return false;
  }

  if (rows.length === 0) {
    toast(appUiText("Validation Error"), appUiText("Please add at least one date in Time Request Info via 'Browse'."), "error");
    return false;
  }

  if (rows.some((row) => !row.newClockIn && !row.newClockOut)) {
    toast(appUiText("Validation Error"), appUiText("Enter at least one requested time for each date."), "error");
    return false;
  }

  return true;
}

/**
 * Combine row and general remarks, supplying a default reason when both are empty.
 */
function getRowReason(remark: string, generalRemark: string, isSelfRequest: boolean): string {
  const defaultReason = isSelfRequest
    ? "Attendance adjustment requested by employee"
    : "Manual adjustment requested by HR";
  const trimmedRemark = remark.trim();
  return trimmedRemark
    ? `${generalRemark.trim()} (${trimmedRemark})`.trim()
    : generalRemark.trim() || defaultReason;
}

/**
 * Create one request per date sequentially; earlier successes remain if a later date fails.
 */
async function submitRows(props: SubmitProps, attachmentUrl: string | null, attachmentName: string | null): Promise<void> {
  const { selectedEmployeeId, selectedEmployee, rows, generalRemark, isSelfRequest, currentUserId, actorName, actorRole } = props;
  for (const item of rows) {
    const remark = getRequestedPunchRemarks(item);
    const rowRemarkText = getRowReason(remark, generalRemark, isSelfRequest);
    await createTimeRequest(
      {
        employee_id: selectedEmployeeId,
        auto_approve: Boolean(props.autoApprove),
        branch_id: selectedEmployee?.branch_id || null,
        date: item.date,
        work_location_id: item.workLocationId || null,
        request_type: item.newClockIn && item.newClockOut ? "both" : item.newClockIn ? "in" : "out",
        requested_time_in: item.newClockIn ? `${item.newClockIn}:00` : null,
        requested_time_out: item.newClockOut ? `${item.newClockOut}:00` : null,
        reason: rowRemarkText,
        remark: remark || null,
        attachment_url: attachmentUrl,
        attachment_name: attachmentName,
        created_by: currentUserId || null,
      },
      actorName,
      actorRole
    );
  }
}

/**
 * Build the form handler for the current request draft.
 */
export function createTimeRequestSubmit(props: SubmitProps) {
  /**
   * Prevent native form submission and start the request workflow.
   */
  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    await submitTimeRequest(props);
  };

  return handleSubmit;
}

/**
 * Validate, upload, and submit the draft, applying authorized direct corrections immediately.
 */
async function submitTimeRequest(props: SubmitProps): Promise<void> {
  if (!validateSubmission(props)) return;

  props.setSubmitting(true);
  try {
    const { attachmentUrl, attachmentName } = await uploadRequestAttachment(props.selectedFile, props.selectedEmployeeId || undefined);
    await submitRows(props, attachmentUrl, attachmentName);

    toast(
      appUiText("Time Request Created"),
      appUiText(props.autoApprove
        ? "Created {{value0}} record(s) and applied to attendance."
        : "Created {{value0}} time adjustment request(s) queued for confirmation.", { value0: (props.rows.length) }),
      "success"
    );
    props.onSuccess();
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create time requests.";
    toast(appUiText("Submission Failed"), message, "error");
  } finally {
    props.setSubmitting(false);
  }
}
