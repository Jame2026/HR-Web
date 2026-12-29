import { conditionBetweenSteps } from "./approvalStepHelpers";
import { numberApprovalSteps } from "./reviewerTitles";
import type { ApprovalFlow, NumberedApprovalStep } from "./types";

export function flowDisplayRows(steps: ApprovalFlow["steps"]) {
  let previous: NumberedApprovalStep | undefined;
  return numberApprovalSteps(steps).flatMap(step => step.reviewers.map((reviewer, reviewerIndex) => {
    const rule = step.mode === "CC" ? "CC" : conditionBetweenSteps(previous, step);
    if (step.mode !== "CC") previous = step;
    return { step, reviewer, reviewerIndex, rule, key: `${step.number}-${reviewerIndex}` };
  }));
}
