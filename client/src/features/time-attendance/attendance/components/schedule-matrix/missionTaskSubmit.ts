import { supabase } from "@/lib/supabase";
import { uploadFileToS3 } from "@/lib/s3-storage";
import { applyUserEmployeeFilter } from "@/lib/phoneUtils";
import { notifyMissionInvitation } from "@/features/operations/tasks/services/missionNotificationService";
import type { FullEmployee } from "@/features/operations/missions/CreateMissionPage";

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
}

export async function submitMissionTask(params: SubmitMissionTaskParams) {
  const {
    userEmail,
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
  } = params;

  let uploadedUrl: string | null = null;
  if (attachmentFile) {
    try {
      const up = await uploadFileToS3(attachmentFile, "missions/attachments");
      if (up?.url) uploadedUrl = up.url;
    } catch (uploadErr) {
      console.warn("Failed to upload mission attachment to AWS S3:", uploadErr);
    }
  }

  let creatorId = selectedEmpId;
  if (userEmail) {
    const meQuery = applyUserEmployeeFilter(supabase.from("employees").select("id").limit(1), userEmail);
    const { data: meRows } = await meQuery;
    if (meRows && meRows.length > 0) creatorId = meRows[0].id;
  }

  const assigneeIds = Array.from(new Set([selectedEmpId, ...selectedOthers.map((o) => o.id)]));

  let taskDesc = detail.trim();
  const timeInfo =
    (missionFor === "hourly" || missionFor === "half_day") && fromTime && toTime
      ? `\nTime: ${fromTime} - ${toTime}`
      : "";
  if (missionType) taskDesc = `Type: ${missionType} (${missionFor.toUpperCase()})${timeInfo}\n\n${taskDesc}`;
  if (remark.trim()) taskDesc += `\n\nRemark: ${remark.trim()}`;
  if (selectedOthers.length > 0) {
    taskDesc += `\n\nTeam: ${selectedOthers.map((o) => `${o.last_name} ${o.first_name}`).join(", ")}`;
  }
  if (uploadedUrl) taskDesc += `\n\nAttachment: ${uploadedUrl}`;
  else if (attachmentFile) taskDesc += `\n\nAttachment: ${attachmentFile.name}`;

  const todayStr = new Date().toISOString().slice(0, 10);
  const startDate = fromDate || toDate || todayStr;
  const endDate = toDate || fromDate || todayStr;

  if (isOutsideWork) {
    const outsideRows = assigneeIds.map((empId) => ({
      title: subject.trim(),
      description: taskDesc,
      employee_id: empId,
      assigned_by: creatorId,
      branch_id: primaryEmployee?.branch_id || null,
      work_type: "Outside Work",
      work_date: startDate,
      status: "in_progress",
      work_status: null,
    }));
    const { error } = await supabase.from("working_outside").insert(outsideRows);
    if (error) throw error;
  } else {
    const missionRows = assigneeIds.map((empId) => ({
      title: subject.trim(),
      description: taskDesc,
      employee_id: empId,
      assigned_by: creatorId,
      branch_id: primaryEmployee?.branch_id || null,
      mission_type: missionType || "Official Mission",
      mission_for: missionFor || "daily",
      from_date: startDate,
      to_date: endDate,
      from_time: (missionFor === "hourly" || missionFor === "half_day") ? fromTime || null : null,
      to_time: (missionFor === "hourly" || missionFor === "half_day") ? toTime || null : null,
      total_days: totalDays || 1,
      remark: remark.trim() || null,
      attachment_url: uploadedUrl || null,
      attachment_name: attachmentFile ? attachmentFile.name : null,
      team_employee_ids: selectedOthers.map((o) => o.id),
      status: "todo",
      priority: "high",
    }));
    const { error } = await supabase.from("missions").insert(missionRows);
    if (error) throw error;
  }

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
      subject: subject.trim(),
      missionType,
      missionFor,
      fromDate: startDate,
      toDate: endDate,
      totalDays,
      primaryEmployee: leadEmp,
      selectedOthers,
      detail: detail.trim(),
      remark: remark.trim() || undefined,
    });
  } catch (notifErr) {
    console.warn("Failed to send mission notification (non-blocking):", notifErr);
  }
}
