import type { NumberedApprovalStep, ApprovalStep } from "./types";

/** Gives each step a number (its position when missing) and sorts by it. */
export function numberApprovalSteps(steps: ApprovalStep[]): NumberedApprovalStep[] {
  return steps.map((step, index) => ({ ...step, number: step.number ?? index + 1 }))
    .sort((first, second) => first.number - second.number);
}
/** Default title for a reviewer: "Notified to" for CC, "Approved by" otherwise. */
export function defaultReviewerTitle(mode: ApprovalStep["mode"]) {
  return mode === "CC" ? "Notified to" : "Approved by";
}
/** Title shown in the input: the typed title, or the mode's default, translated. */
export function resolveReviewerTitleInput(title: string | undefined, mode: ApprovalStep["mode"], translate: (text: string) => string) {
  const trimmed = title?.trim();
  return trimmed ? translate(trimmed) : translate(defaultReviewerTitle(mode));
}
/** Swaps an untouched default title for the new mode's default when the step mode changes; custom titles are kept. */
export function titleForStepModeChange(
  title: string | undefined, previousMode: ApprovalStep["mode"], nextMode: ApprovalStep["mode"], translate: (text: string) => string,
) {
  const previousDefault = translate(defaultReviewerTitle(previousMode));
  const nextDefault = translate(defaultReviewerTitle(nextMode));
  if (previousDefault === nextDefault) return title;
  const trimmed = title?.trim() ?? "";
  return !trimmed || trimmed === previousDefault ? nextDefault : title;
}
/** Title to save: undefined when empty, the English default key when the translated default was left as is, else the custom text. */
export function normalizeReviewerTitle(title: string | undefined, mode: ApprovalStep["mode"], translate: (text: string) => string) {
  const trimmed = title?.trim();
  if (!trimmed) return undefined;
  const fallback = defaultReviewerTitle(mode);
  return trimmed === translate(fallback) ? fallback : trimmed;
}
