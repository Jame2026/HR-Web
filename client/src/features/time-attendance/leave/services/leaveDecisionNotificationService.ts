import { notify } from "@/lib/notify";
import { notifyTelegramEvent, escapeTelegramHtml, hrNexusUrl } from "@/lib/telegramNotify";
import type { LeaveRequest } from "../types";
import { LEAVE_TYPE_CONFIG } from "../constants";
import { getLeaveEmployeeName } from "../utils/leaveDisplayUtils";

export async function notifyLeaveManagerEndorsed({
  request,
  managerName,
  note,
  isBuAdminEndorsement = false,
}: {
  request: LeaveRequest;
  managerName: string;
  managerRole: string;
  note?: string;
  isBuAdminEndorsement?: boolean;
}) {
  const empName = getLeaveEmployeeName(request.employees);
  const leaveLabel = LEAVE_TYPE_CONFIG[request.leave_type]?.label || request.leave_type;
  const sDate = request.start_date?.split("T")[0] || request.start_date;
  const eDate = request.end_date?.split("T")[0] || request.end_date;
  const durationStr = `${request.days} day(s) (${sDate} → ${eDate})`;
  const endorserTitle = isBuAdminEndorsement ? "BU Admin" : "Line Manager";

  if (request.employee_id) {
    await notify({
      recipientUserId: request.employee_id,
      source: "leave",
      type: "info",
      title: `Leave Endorsed by ${endorserTitle}`,
      message: `${endorserTitle} ${managerName} endorsed your ${leaveLabel} leave request. Forwarded to HR Division for final approval.`,
      entityId: request.id,
      skipTelegram: true,
    });
  }

  await notify({
    source: "leave",
    type: "action_required",
    title: `Step 1 Endorsed (${endorserTitle}) — Final HR Approval Required`,
    message: `${endorserTitle} ${managerName} endorsed ${empName}'s ${leaveLabel} leave (${durationStr}). Ready for final authorization.`,
    entityId: request.id,
    skipTelegram: true,
  });

  await notifyTelegramEvent(
    `<b>📋 Step 1 Endorsed: Awaiting Final HR Approval</b>\n\n` +
      `<b>Employee:</b> ${escapeTelegramHtml(empName)}\n` +
      `<b>Leave Type:</b> ${escapeTelegramHtml(leaveLabel)}\n` +
      `<b>Duration:</b> ${durationStr}\n` +
      `<b>Endorsed By:</b> ${escapeTelegramHtml(managerName)} (${escapeTelegramHtml(endorserTitle)})\n` +
      (note ? `<b>Note:</b> ${escapeTelegramHtml(note)}\n` : "") +
      `<b>Next Step:</b> Final sign-off by HR Division`,
    { text: "Review for Final Approval", url: hrNexusUrl(`/leave?highlight=${request.id}`) }
  );
}

export async function notifyLeaveFinalDecision({
  request,
  approverName,
  approverRole,
  isApproved,
  note,
}: {
  request: LeaveRequest;
  approverName: string;
  approverRole: string;
  isApproved: boolean;
  note?: string;
}) {
  const empName = getLeaveEmployeeName(request.employees);
  const leaveLabel = LEAVE_TYPE_CONFIG[request.leave_type]?.label || request.leave_type;
  const sDate = request.start_date?.split("T")[0] || request.start_date;
  const eDate = request.end_date?.split("T")[0] || request.end_date;
  const durationStr = `${request.days} day(s) (${sDate} → ${eDate})`;

  if (request.employee_id) {
    await notify({
      recipientUserId: request.employee_id,
      source: "leave",
      type: isApproved ? "success" : "error",
      title: isApproved ? "Leave Fully Approved" : "Leave Request Rejected",
      message: isApproved
        ? `Your ${leaveLabel} leave (${durationStr}) was granted final approval by ${approverName}.`
        : `Your ${leaveLabel} leave request was rejected by ${approverName}.${note ? ` Reason: ${note}` : ""}`,
      entityId: request.id,
      skipTelegram: true,
    });
  }

  await notifyTelegramEvent(
    `<b>${isApproved ? "✅ Leave Request Fully Approved (HR Final)" : "❌ Leave Request Rejected"}</b>\n\n` +
      `<b>Employee:</b> ${escapeTelegramHtml(empName)}\n` +
      `<b>Leave Type:</b> ${escapeTelegramHtml(leaveLabel)}\n` +
      `<b>Duration:</b> ${durationStr}\n` +
      `<b>Authorized By:</b> ${escapeTelegramHtml(approverName)} (${escapeTelegramHtml(approverRole)})\n` +
      (note ? `<b>Note:</b> ${escapeTelegramHtml(note)}\n` : ""),
    { text: "View Leave Record", url: hrNexusUrl(`/leave?highlight=${request.id}`) }
  );
}
