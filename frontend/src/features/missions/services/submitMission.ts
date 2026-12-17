import { api } from "@/shared/lib/apiClient";
import { uploadFileToS3 } from "@/lib/s3-storage";
import { notifyMissionInvitation } from "./missionNotificationService";
import type { FullEmployee } from "@/features/attendance-scheduling";

export interface SubmitMissionTaskParams {
  userEmail?: string | null;
  selectedEmpId: string;
  primaryEmployee?: FullEmployee | null;
  selectedOthers: FullEmployee[];
  missionType: string;
  missionFor: "daily" | "hourly" | "half_day";
  subject: string;
  detail: string;
  remark: string;
  fromDate: string;
  toDate: string;
  totalDays: number;
  attachmentFile?: File | null;
  fromTime?: string;
  toTime?: string;
  isOutsideWork?: boolean;
  isSelfRequest?: boolean;
  /** Super admin "Create New Mission": the backend saves it approved, with no approval flow. */
  autoApprove?: boolean;
  workLocation?: { address: string; latitude: number | null; longitude: number | null; accuracyM: number | null };
}

export async function submitMissionTask(params: SubmitMissionTaskParams) {
  const {
    selectedEmpId,
    primaryEmployee,
    selectedOthers,
    missionType,
    missionFor,
    subject,
    detail,
    remark,
    fromDate,
    toDate,
    totalDays,
    attachmentFile,
    fromTime,
    toTime,
    isOutsideWork,
    isSelfRequest,
    workLocation,
    autoApprove,
  } = params;

  let uploadedUrl: string | null = null;
  if (attachmentFile) {
    try {
      const up = await uploadFileToS3(attachmentFile, { purpose: "mission", ownerId: selectedEmpId || undefined });
      if (up?.url) uploadedUrl = up.url;
    } catch (uploadErr) {
      console.warn("Failed to upload mission attachment to AWS S3:", uploadErr);
    }
  }

  const assigneeIds = Array.from(new Set([selectedEmpId, ...selectedOthers.map((o) => o.id)]));

  let taskDesc = detail.trim();
  const timeInfo =
    (missionFor === "hourly" || missionFor === "half_day") && fromTime && toTime
      ? `\nTime: ${fromTime} - ${toTime}`
      : "";
  if (missionType) taskDesc = `Type: ${missionType} (${missionFor.toUpperCase()})${timeInfo}\n\n${taskDesc}`;
  if (remark.trim()) taskDesc += `\n\nRemark: ${remark.trim()}`;
  if (selectedOthers.length > 0) taskDesc += `\n\nTeam: ${selectedOthers.map((o) => `${o.last_name} ${o.first_name}`).join(", ")}`;
  if (uploadedUrl) taskDesc += `\n\nAttachment: ${uploadedUrl}`;
  else if (attachmentFile) taskDesc += `\n\nAttachment: ${attachmentFile.name}`;

  const todayStr = new Date().toISOString().slice(0, 10);
  const startDate = fromDate || toDate || todayStr;
  const endDate = toDate || fromDate || todayStr;
  const payloadDescription = `Mission type: ${missionType} (${missionFor})\nFrom: ${startDate}${fromTime ? ` ${fromTime}` : ""}\nTo: ${endDate}${toTime ? ` ${toTime}` : ""}\nTotal days: ${totalDays}\n\n${taskDesc}`;
  if (isSelfRequest) {
    await api.post("/working-outside", {
      title: subject.trim(), description: payloadDescription, workDate: startDate,
      address: workLocation?.address || null, latitude: workLocation?.latitude ?? null,
      longitude: workLocation?.longitude ?? null, accuracyM: workLocation?.accuracyM ?? null,
      requestApproval: true,
    });
    return;
  }
  await api.post("/missions/scheduled-task", {
    employeeIds: assigneeIds,
    branchId: primaryEmployee?.branch_id || null,
    title: subject.trim(),
    description: taskDesc,
    outsideWork: Boolean(isOutsideWork),
    missionType: missionType || "Official Mission",
    missionFor: missionFor || "daily",
    fromDate: startDate,
    toDate: endDate,
    fromTime: (missionFor === "hourly" || missionFor === "half_day") ? fromTime || null : null,
    toTime: (missionFor === "hourly" || missionFor === "half_day") ? toTime || null : null,
    totalDays: totalDays || 1,
    remark: remark.trim() || null,
    attachmentUrl: uploadedUrl,
    attachmentName: attachmentFile ? attachmentFile.name : null,
    address: workLocation?.address || null,
    latitude: workLocation?.latitude ?? null,
    longitude: workLocation?.longitude ?? null,
    accuracyM: workLocation?.accuracyM ?? null,
    ...(autoApprove ? { autoApprove: true } : {}),
  });
  // Send notifications: Telegram group + in-app system notifications for employees with accounts
  const leadEmp =
    primaryEmployee ||
    ({
      id: selectedEmpId,
      first_name: "Staff",
      last_name: "",
      department: "General",
      email: "",
    } as any);

  try {
    await notifyMissionInvitation({
      missionTitle: subject.trim(),
      missionType,
      missionFor,
      fromDate: startDate,
      toDate: endDate,
      totalDays,
      primaryEmployee: leadEmp,
      teamMembers: selectedOthers,
      detail: detail.trim(),
      remark: remark.trim() || undefined,
    }, Boolean(isOutsideWork));
  } catch (notifErr) {
    console.warn("Failed to send mission notification (non-blocking):", notifErr);
  }
}
