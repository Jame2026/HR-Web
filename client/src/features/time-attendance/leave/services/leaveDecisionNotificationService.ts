import { notify } from "@/lib/notify";
import { notifyTelegramEvent, escapeTelegramHtml, hrNexusUrl } from "@/lib/telegramNotify";
import type { LeaveRequest, Employee } from "../types";
import { LEAVE_TYPE_CONFIG } from "../constants";
import { getLeaveEmployeeName } from "../utils/leaveDisplayUtils";
import { resolveLeaveApproverRecipients, resolveAuthUserId } from "./leaveApproverNotificationHelper";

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

  const reqEmp = (request.employees ? ({ id: request.employee_id, ...request.employees } as unknown as Employee) : null);
  const approvers = await resolveLeaveApproverRecipients(reqEmp);
  const requesterUid =
    approvers.requesterUserId ||
    (request.employee_id ? await resolveAuthUserId({ employeeId: request.employee_id }) : null);

  const requesterUids = approvers.requesterUserIds?.length > 0
    ? approvers.requesterUserIds
    : (requesterUid ? [requesterUid] : []);

  // 1. Notify Requesting Employee
  for (const uid of requesterUids) {
    await notify({
      recipientUserId: uid,
      source: "leave",
      type: "info",
      title: `Leave Endorsed by ${endorserTitle}`,
      message: `${endorserTitle} ${managerName} endorsed your ${leaveLabel} leave request. Forwarded to HR Division for final approval.`,
      entityId: request.id,
      branchId: null,
      skipTelegram: true,
    });
  }

  // 2. Notify Configured HR Reviewers (CC)
  for (const hr of approvers.hrReviewers) {
    const hrUids = hr.userIds?.length > 0 ? hr.userIds : (hr.userId ? [hr.userId] : []);
    for (const uid of hrUids) {
      if (uid && !requesterUids.includes(uid)) {
        await notify({
          recipientUserId: uid,
          source: "leave",
          type: "action_required",
          title: `Step 1 Endorsed (${endorserTitle}) — Final HR Approval Required (CC)`,
          message: `${endorserTitle} ${managerName} endorsed ${empName}'s ${leaveLabel} leave (${durationStr}). Ready for final authorization.`,
          entityId: request.id,
          branchId: null,
          skipTelegram: true,
        });
      }
    }
  }

  // 3. Broadcast Alert for HR Division
  await notify({
    source: "leave",
    type: "action_required",
    title: `Step 1 Endorsed (${endorserTitle}) — Final HR Approval Required`,
    message: `${endorserTitle} ${managerName} endorsed ${empName}'s ${leaveLabel} leave (${durationStr}). Ready for final authorization.`,
    entityId: request.id,
    branchId: null,
    skipTelegram: true,
  });

  // 4. Telegram Alert
  await notifyTelegramEvent(
    `<b>📋 Step 1 Endorsed: Awaiting Final HR Approval</b>\n\n` +
      `<b>Employee:</b> ${escapeTelegramHtml(empName)}\n` +
      `<b>Leave Type:</b> ${escapeTelegramHtml(leaveLabel)}\n` +
      `<b>Duration:</b> ${durationStr}\n` +
      `<b>Endorsed By:</b> ${escapeTelegramHtml(managerName)} (${escapeTelegramHtml(endorserTitle)})\n` +
      (approvers.hrReviewers.length > 0 ? `<b>HR CC:</b> ${escapeTelegramHtml(approvers.hrReviewers.map((h) => h.name).join(", "))}\n` : "") +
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

  const reqEmp = (request.employees ? ({ id: request.employee_id, ...request.employees } as unknown as Employee) : null);
  const approvers = await resolveLeaveApproverRecipients(reqEmp);
  const requesterUid =
    approvers.requesterUserId ||
    (request.employee_id ? await resolveAuthUserId({ employeeId: request.employee_id }) : null);

  const requesterUids = approvers.requesterUserIds?.length > 0
    ? approvers.requesterUserIds
    : (requesterUid ? [requesterUid] : []);

  // 1. Notify Requesting Employee
  for (const uid of requesterUids) {
    await notify({
      recipientUserId: uid,
      source: "leave",
      type: isApproved ? "success" : "error",
      title: isApproved ? "Leave Fully Approved" : "Leave Request Rejected",
      message: isApproved
        ? `Your ${leaveLabel} leave (${durationStr}) was granted final approval by ${approverName}.`
        : `Your ${leaveLabel} leave request was rejected by ${approverName}.${note ? ` Reason: ${note}` : ""}`,
      entityId: request.id,
      branchId: null,
      skipTelegram: true,
    });
  }

  // 2. Notify Configured HR Reviewers (CC)
  for (const hr of approvers.hrReviewers) {
    const hrUids = hr.userIds?.length > 0 ? hr.userIds : (hr.userId ? [hr.userId] : []);
    for (const uid of hrUids) {
      if (uid && !requesterUids.includes(uid)) {
        await notify({
          recipientUserId: uid,
          source: "leave",
          type: isApproved ? "success" : "error",
          title: isApproved ? "Leave Request Approved (CC)" : "Leave Request Rejected (CC)",
          message: isApproved
            ? `${empName}'s ${leaveLabel} leave (${durationStr}) was granted final approval by ${approverName}.`
            : `${empName}'s ${leaveLabel} leave request was rejected by ${approverName}.${note ? ` Reason: ${note}` : ""}`,
          entityId: request.id,
          branchId: null,
          skipTelegram: true,
        });
      }
    }
  }

  // 3. Notify Supervisor (if supervisor is distinct from requester and approver)
  const supervisorUids = approvers.supervisorUserIds?.length > 0
    ? approvers.supervisorUserIds
    : (approvers.supervisorUserId ? [approvers.supervisorUserId] : []);
  for (const uid of supervisorUids) {
    if (uid && !requesterUids.includes(uid)) {
      await notify({
        recipientUserId: uid,
        source: "leave",
        type: isApproved ? "success" : "error",
        title: isApproved ? "Leave Approved by HR" : "Leave Rejected by HR",
        message: `${empName}'s ${leaveLabel} leave (${durationStr}) was ${isApproved ? "approved" : "rejected"} by ${approverName}.`,
        entityId: request.id,
        branchId: null,
        skipTelegram: true,
      });
    }
  }

  // 4. Telegram Alert
  await notifyTelegramEvent(
    `<b>${isApproved ? "✅ Leave Request Fully Approved (HR Final)" : "❌ Leave Request Rejected"}</b>\n\n` +
      `<b>Employee:</b> ${escapeTelegramHtml(empName)}\n` +
      `<b>Leave Type:</b> ${escapeTelegramHtml(leaveLabel)}\n` +
      `<b>Duration:</b> ${durationStr}\n` +
      `<b>Authorized By:</b> ${escapeTelegramHtml(approverName)} (${escapeTelegramHtml(approverRole)})\n` +
      (approvers.hrReviewers.length > 0 ? `<b>HR CC:</b> ${escapeTelegramHtml(approvers.hrReviewers.map((h) => h.name).join(", "))}\n` : "") +
      (note ? `<b>Note:</b> ${escapeTelegramHtml(note)}\n` : ""),
    { text: "View Leave Record", url: hrNexusUrl(`/leave?highlight=${request.id}`) }
  );
}
