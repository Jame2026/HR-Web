import type { DisplayApprovalStep, ReviewApprovalStep } from "./types";

/** Expands stages into display rows: each OR group becomes its own Step row, keeping the original stage number. */
export function expandApprovalDisplaySteps(stages: ReviewApprovalStep[]): DisplayApprovalStep[] {
  const rows: Omit<DisplayApprovalStep, "step">[] = [];
  for (const stage of stages) {
    const groups = stage.mode === "OR"
      ? (stage.groups?.length ? stage.groups : stage.reviewers.map(name => [name]))
      : [stage.reviewers];
    // Requests saved before reviewers were de-duplicated can list the same person in two groups of one step: show them once.
    const seen = new Set<string>();
    for (const group of groups) {
      const names = [...new Set(group)].filter(name => name && !seen.has(name));
      names.forEach(name => seen.add(name));
      if (names.length) rows.push({ stageNumber: stage.number, mode: stage.mode, reviewers: names });
    }
  }
  return rows.map((row, index) => ({ ...row, step: index + 1 }));
}

export function findStepDecision<T extends { step: number | null; reviewer: string }>(
  decisions: T[], stageNumber: number, reviewers: string[],
): T | undefined {
  return [...decisions].reverse()
    .find(item => item.step === stageNumber && reviewers.includes(item.reviewer));
}
