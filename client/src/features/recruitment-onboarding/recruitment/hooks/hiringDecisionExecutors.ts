import { api } from "@/shared/lib/apiClient";
import {
  notifyStageTransition,
  notifyFullRequisitionApproval,
  notifyRequisitionRejectedOrRevised,
} from "../services/notifications/recruitmentEventTriggers";
import type { HiringRequest } from "../types";

export interface ProcessDecisionContext {
  targetRequest: HiringRequest;
  actorName: string;
  actorRole: string;
  userBranchName?: string;
  isChairmanOrSuper: boolean;
}

export async function executeApprovalStep(ctx: ProcessDecisionContext) {
  const { targetRequest, actorName, actorRole, userBranchName } = ctx;
  const status = targetRequest.status || "pending";
  const isStage1Branch = status === "pending" || status === "pending_branch_review";
  const isStage2HrReview = status === "pending_hr_review";
  const isStage3HrAdmin = status === "pending_hr_admin_review";
  const originatingBranch = targetRequest.branches?.name || userBranchName || "Headquarters";
  const currentBranch = userBranchName || "HR Division";
  const decisionUrl = `/recruitment/hiring-requests/${encodeURIComponent(targetRequest.id)}/decision`;

  if (isStage1Branch) {
    await api.post(decisionUrl, { action: "approve" });
    const branches = await api.get<Array<{ id: string; name: string }>>("/reference/branches").catch(() => []);
    const hrBranch = branches.find((branch) => /hr/i.test(branch.name));
    await notifyStageTransition(targetRequest, "HR Manager Review", "HR Manager", actorName, actorRole, hrBranch?.id || null, {
      businessUnit: originatingBranch,
      targetBusinessUnit: "HR Division",
      isCrossBu: originatingBranch !== "HR Division",
      auditAction: "requisition_branch_approved",
      description: `${actorName} (${actorRole}) approved requisition ${targetRequest.requisition_id || targetRequest.title}. Business Unit: ${originatingBranch}.`,
    });
    return { title: "Endorsed", message: `Requisition endorsed by ${actorName} and forwarded to HR Manager.` };
  }

  if (isStage2HrReview) {
    await api.post(decisionUrl, { action: "approve" });
    await notifyStageTransition(targetRequest, "HR Admin Director Approval", "HR Admin Director", actorName, actorRole, null, {
      businessUnit: originatingBranch,
      targetBusinessUnit: "HR Division",
      isCrossBu: true,
      auditAction: "requisition_hr_manager_reviewed",
      description: `${actorName} (HR Manager) reviewed and endorsed requisition ${targetRequest.requisition_id || targetRequest.title} for ${originatingBranch}.`,
    });
    return { title: "Reviewed & Forwarded", message: `Requisition reviewed by HR Manager ${actorName} and forwarded to HR Admin Director.` };
  }

  if (isStage3HrAdmin) {
    await api.post(decisionUrl, { action: "approve" });
    await notifyStageTransition(targetRequest, "Chairwoman / Chairman Final Authorization", "Chairwoman / Executive Chairman", actorName, actorRole, null, {
      businessUnit: originatingBranch,
      targetBusinessUnit: "Supreme Executive",
      isCrossBu: true,
      auditAction: "requisition_hr_director_authorized",
      description: `${actorName} (HR Admin Director) authorized requisition ${targetRequest.requisition_id || targetRequest.title} for ${originatingBranch}. Forwarded to Chairwoman.`,
    });
    return { title: "Approved & Escalated", message: `Requisition approved by HR Admin Director ${actorName} and forwarded to Chairwoman/Chairman.` };
  }

  const result = await api.post<{ job?: { id: string } | null }>(decisionUrl, { action: "approve" });
  await notifyFullRequisitionApproval(targetRequest, actorName, actorRole, result.job?.id, {
    businessUnit: originatingBranch,
    isCrossBu: true,
    description: `${actorName} (${actorRole}) granted final authorization for requisition ${targetRequest.requisition_id || targetRequest.title}. Business Unit: ${originatingBranch}. Job opening is live.`,
  });
  return { title: "Authorized & Live", message: `Requisition authorized by ${actorName}. Recruiter sourcing triggered and job opening live.` };
}

export async function executeRejectionStep(ctx: ProcessDecisionContext, reason: string) {
  const { targetRequest, actorName, actorRole } = ctx;
  await api.post(`/recruitment/hiring-requests/${encodeURIComponent(targetRequest.id)}/decision`, {
    action: "reject",
    reason: reason.trim(),
  });
  await notifyRequisitionRejectedOrRevised(targetRequest, actorName, actorRole, reason.trim(), false);
  return { title: "Requisition Rejected", message: "Decision recorded, requester and recruiter notified." };
}
