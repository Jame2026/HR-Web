import { api } from "@/shared/lib/apiClient";
import { uploadFile } from "@/lib/storage";
import type { OvertimeRecord, NewOvertimeForm, OvertimeStatus } from "../types/overtimeTypes";

export function calcOvertimeHours(
  fromDate: string,
  toDate: string,
  timeIn: string,
  timeOut: string,
  breakMinutes: number = 0
): number {
  if (!timeIn || !timeOut) return 0;
  const [inH, inM] = timeIn.slice(0, 5).split(":").map(Number);
  const [outH, outM] = timeOut.slice(0, 5).split(":").map(Number);
  if (isNaN(inH) || isNaN(inM) || isNaN(outH) || isNaN(outM)) return 0;

  let dailyMinutes = outH * 60 + outM - (inH * 60 + inM) - (breakMinutes || 0);
  if (dailyMinutes < 0) dailyMinutes += 24 * 60; // Cross midnight

  // Calculate day difference (inclusive)
  const d1 = new Date(fromDate);
  const d2 = new Date(toDate);
  const diffTime = Math.max(0, d2.getTime() - d1.getTime());
  const days = Math.max(1, Math.round(diffTime / (1000 * 60 * 60 * 24)) + 1);

  const totalMin = Math.max(0, dailyMinutes * (days || 1));
  return parseFloat((totalMin / 60).toFixed(2));
}

export async function fetchOvertimeRecords(
  targetBranch?: string | null,
  employeeId?: string | null
): Promise<OvertimeRecord[]> {
  const query = new URLSearchParams();
  if (employeeId) query.set("employeeId", employeeId);
  else if (targetBranch) query.set("branchId", targetBranch);
  try {
    return await api.get<OvertimeRecord[]>(`/attendance/overtime${query.size ? `?${query}` : ""}`);
  } catch (error) {
    console.error("Error fetching overtime records:", error);
    return [];
  }
}

export async function createOvertimeRecord(params: {
  form: NewOvertimeForm;
  branchId?: string | null;
  file?: File | null;
}): Promise<{ ok: boolean; error?: string }> {
  // branchId is ignored: the server takes the branch from the employee record.
  const { form, file } = params;
  try {
    let attachmentUrl = form.attachment_url || null;
    let attachmentName = form.attachment_name || null;

    if (file) {
      attachmentName = file.name;
      try {
        attachmentUrl = await uploadFile("overtime-attachments", file.name, file);
      } catch (upErr: any) {
        console.warn("Upload fallback warning:", upErr);
      }
    }

    await api.post("/attendance/overtime", {
      employee_id: form.employee_id,
      overtime_type: form.overtime_type,
      from_date: form.from_date,
      to_date: form.to_date,
      time_in: form.time_in,
      time_out: form.time_out,
      break_minutes: form.break_minutes || 0,
      reason: form.reason.trim(),
      remark: form.remark.trim() || null,
      attachment_url: attachmentUrl,
      attachment_name: attachmentName,
      status: form.approval_status || "pending",
      approver_employee_id: form.approver_employee_id || null,
      approval_date: form.approval_date || null,
      rejection_reason: form.rejection_reason || null,
    });

    return { ok: true };
  } catch (err: any) {
    console.error("Failed to create overtime record:", err);
    return { ok: false, error: err.message || "Failed to create overtime" };
  }
}

export async function updateOvertimeStatus(
  id: string,
  status: OvertimeStatus,
  _approverEmployeeId?: string | null,
  rejectionReason?: string | null
): Promise<boolean> {
  // The server records the signed-in employee as approver.
  try {
    await api.patch(`/attendance/overtime/${id}/status`, { status, rejection_reason: rejectionReason || null });
    return true;
  } catch (error) {
    console.error("Error updating overtime status:", error);
    return false;
  }
}

export async function deleteOvertimeRecord(id: string): Promise<boolean> {
  try {
    await api.delete(`/attendance/overtime/${id}`);
    return true;
  } catch (error) {
    console.error("Error deleting overtime record:", error);
    return false;
  }
}
