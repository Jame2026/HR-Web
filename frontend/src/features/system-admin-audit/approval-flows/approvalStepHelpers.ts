import type { ApprovalStep, NumberedApprovalStep } from "./types";

/** True when an employee or role reviewer has nothing selected yet. */
export function hasMissingReviewerTarget(stage: ApprovalStep) {
  return stage.reviewers.some(reviewer =>
    (reviewer.type === "employee" || reviewer.type === "role") && !reviewer.target);
}

/** Condition shown between two steps: none around CC, the mode inside one stage, AND between stages. */
export function conditionBetweenSteps(previous?: NumberedApprovalStep, next?: NumberedApprovalStep) {
  if (!previous || !next || previous.mode === "CC" || next.mode === "CC") return undefined;
  return previous.number === next.number ? next.mode : "AND";
}

/** Steps with one reviewer removed; drops a step that has no reviewers left. */
export function removeReviewerFromStep(steps: NumberedApprovalStep[], stepNumber: number, reviewerIndex: number) {
  return steps.map(step => step.number === stepNumber
    ? { ...step, reviewers: step.reviewers.filter((_, index) => index !== reviewerIndex) }
    : step).filter(step => step.reviewers.length > 0);
}
