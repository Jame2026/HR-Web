import { notify } from "@/lib/notify";
import { notifyTelegramEvent, escapeTelegramHtml, hrNexusUrl } from "@/lib/telegramNotify";
import type { Employee, LeaveRequest } from "../types";
import { LEAVE_TYPE_CONFIG } from "../constants";
import { getApplicantTier } from "../utils/leaveApprovalChain";
import { getLeaveEmployeeName } from "../utils/leaveDisplayUtils";
import { resolveLeaveApproverRecipients } from "./leaveApproverNotificationHelper";

export { notifyLeaveManagerEndorsed, notifyLeaveFinalDecision } from "./leaveDecisionNotificationService";

interface NewLeaveParams {
  request: LeaveRequest | { id: string; leave_type: string; days: number; start_date: string; end_date: string; reason?: string | null };
  requester?: Employee | null;
  actorName: string;
  isDirectHr: boolean;
  approversNotifiedByServer?: boolean;
}

export async function notifyNewLeaveRequest({ request, requester, actorName, isDirectHr, approversNotifiedByServer = false }: NewLeaveParams) {
  const empName = requester ? getLeaveEmployeeName(requester) : actorName;
  const leaveLabel = LEAVE_TYPE_CONFIG[request.leave_type]?.label || request.leave_type;
  const startDate = request.start_date?.split("T")[0] || request.start_date;
  const endDate = request.end_date?.split("T")[0] || request.end_date;
  const durationStr = `${request.days} day(s) (${startDate} → ${endDate})`;
  const tier = getApplicantTier(requester, isDirectHr);

  const approvers = await resolveLeaveApproverRecipients(requester);
  const requesterUid = approvers.requesterUserId;

  const requesterUids = approvers.requesterUserIds?.length > 0 ? approvers.requesterUserIds : (requesterUid ? [requesterUid] : []);
  const supervisorUids = approversNotifiedByServer ? [] : approvers.supervisorUserIds?.length > 0 ? approvers.supervisorUserIds : (approvers.supervisorUserId ? [approvers.supervisorUserId] : []);
  const hodUids = approversNotifiedByServer ? [] : approvers.hodUserIds?.length > 0 ? approvers.hodUserIds : (approvers.hodUserId ? [approvers.hodUserId] : []);
  const hrReviewers = approversNotifiedByServer ? [] : approvers.hrReviewers;

  // 1. Notify the Requesting Employee ONLY (Confirmation Alert)
  for (const uid of requesterUids) {
    await notify({
      recipientUserId: uid,
      source: "leave",
      type: "info",
      title: "New Leave Request Submitted",
      message: `Your ${leaveLabel} leave request (${durationStr}) has been submitted for approval.`,
      entityId: request.id,
      branchId: null,
      skipTelegram: true,
    });
  }

  // 2. Notify Line Supervisor ONLY (Review Required Alert)
  for (const uid of supervisorUids) {
    if (!requesterUids.includes(uid)) {
      await notify({
        recipientUserId: uid,
        source: "leave",
        type: "action_required",
        title: "New Leave Request — Supervisor Review Required",
        message: `${empName} submitted a ${leaveLabel} leave request (${durationStr}). Please review and endorse.`,
        entityId: request.id,
        branchId: null,
        skipTelegram: true,
      });
    }
  }

  // 3. Notify Head of Department (if distinct from supervisor & requester)
  for (const uid of hodUids) {
    if (!requesterUids.includes(uid) && !supervisorUids.includes(uid)) {
      await notify({
        recipientUserId: uid,
        source: "leave",
        type: "action_required",
        title: "New Leave Request — Head of Department Review",
        message: `${empName} (${requester?.department || "Department"}) submitted a ${leaveLabel} leave request (${durationStr}).`,
        entityId: request.id,
        branchId: null,
        skipTelegram: true,
      });
    }
  }

  // 4. Notify Configured HR Reviewers (CC)
  for (const hr of hrReviewers) {
    const hrUids = hr.userIds?.length > 0 ? hr.userIds : (hr.userId ? [hr.userId] : []);
    for (const uid of hrUids) {
      if (uid && !requesterUids.includes(uid) && !supervisorUids.includes(uid) && !hodUids.includes(uid)) {
        await notify({
          recipientUserId: uid,
          source: "leave",
          type: "action_required",
          title: "New Leave Request (CC) — Review & Approval",
          message: `${empName} submitted a ${leaveLabel} leave request (${durationStr}). Supervisor: ${approvers.supervisorName}.`,
          entityId: request.id,
          branchId: null,
          skipTelegram: true,
        });
      }
    }
  }

  // 5. Telegram Group Notification
  const statusStr = approversNotifiedByServer
    ? "Awaiting approval"
    : tier === "bu_admin"
    ? "Awaiting HR Division Final Approval"
    : approvers.hodName !== "—"
    ? "Awaiting Supervisor & Department Head Review"
    : "Awaiting Line Supervisor Endorsement";

  await notifyTelegramEvent(
    `<b>📋 New Leave Request Submitted</b>\n\n` +
      `<b>Employee:</b> ${escapeTelegramHtml(empName)}\n` +
      `<b>Role / Dept:</b> ${escapeTelegramHtml(requester?.role || "Staff")} • ${escapeTelegramHtml(requester?.department || "General")}\n` +
      `<b>Leave Type:</b> ${escapeTelegramHtml(leaveLabel)}\n` +
      `<b>Duration:</b> ${durationStr}\n` +
      (approversNotifiedByServer ? "" : `<b>Supervisor:</b> ${escapeTelegramHtml(approvers.supervisorName)}\n`) +
      (!approversNotifiedByServer && approvers.hodName !== "—" ? `<b>Head of Department:</b> ${escapeTelegramHtml(approvers.hodName)}\n` : "") +
      (hrReviewers.length > 0 ? `<b>HR CC:</b> ${escapeTelegramHtml(hrReviewers.map((h) => h.name).join(", "))}\n` : "") +
      `<b>Status:</b> ${escapeTelegramHtml(statusStr)}\n` +
      (request.reason ? `<b>Reason:</b> ${escapeTelegramHtml(request.reason.split("\n")[0].slice(0, 150))}\n` : ""),
    { text: "Review & Endorse", url: hrNexusUrl(`/leave?highlight=${request.id}`) }
  );
}
