import type { ApprovalProgress, ApprovalStatus } from "@/features/system-admin-audit/approval-flows/types";
import type { LeaveDecisionTrail, LeaveDecisionTrailStep } from "../services/leaveRequestService";

function findCurrentStep(steps: LeaveDecisionTrailStep[]): number | null {
  const numbers = [...new Set(steps.map((step) => step.step))].sort((a, b) => a - b);
  const open = numbers.find((number) => {
    const stage = steps.filter((step) => step.step === number);
    const decided = (step: LeaveDecisionTrailStep) => step.decisions.length > 0;
    return stage[0].condition === "OR" ? !stage.some(decided) : !stage.every(decided);
  });
  return open ?? null;
}

export function buildLeaveTrailProgress(trail: LeaveDecisionTrail, status: string): ApprovalProgress {
  const steps = [...trail.steps].sort((a, b) => a.step - b.step);
  return {
    name: "",
    status: status.toLowerCase() as ApprovalStatus,
    currentStep: findCurrentStep(steps),
    stages: steps.map((step) => {
      const names = step.participants.map((participant) => participant.name);
      return { number: step.step, mode: step.condition, reviewers: names, groups: [names] };
    }),
    reviewerProfiles: steps.flatMap((step) =>
      step.participants.map((participant) => ({
        step: step.step,
        name: participant.name,
        avatar_url: participant.avatarUrl,
        position: participant.role,
      }))
    ),
    decisions: steps.flatMap((step) =>
      step.decisions.map((decision) => ({
        step: step.step,
        action: decision.action,
        remark: decision.note,
        at: decision.createdAt,
        reviewer:
          step.participants.find((participant) => participant.id === decision.employeeId)?.name ||
          decision.employeeId,
      }))
    ),
  };
}
