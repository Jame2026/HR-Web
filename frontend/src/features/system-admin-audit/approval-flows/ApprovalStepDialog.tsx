import { useId, useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { Dialog, DialogContent, DialogTitle } from "@/shared/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { defaultReviewerTitle, normalizeReviewerTitle, numberApprovalSteps, titleForStepModeChange, type NumberedApprovalStep, type ApprovalReviewer, type ApprovalSettings, type ApprovalStep } from "./api";
import { primaryClass, secondaryClass } from "./styles";
import { hasMissingReviewerTarget } from "./approvalStepHelpers";
import { ReviewerFields } from "./ReviewerFields";

/** Dialog to add or edit a step: its condition (AND / OR / CC) and reviewers, saved together with the flow's other steps. */
export function ApprovalStepDialog({ initial, roles, otherSteps, onSave, onClose, busy = false, error, restoreFocus, reviewerIndex, requireApprovalStep, editing = false }: {
  initial: NumberedApprovalStep; roles: ApprovalSettings["roles"]; otherSteps: NumberedApprovalStep[];
  onSave: (steps: NumberedApprovalStep[]) => void; onClose: () => void;
  busy?: boolean; error?: string; restoreFocus?: () => void;
  reviewerIndex?: number; requireApprovalStep?: boolean; editing?: boolean;
}) {
  const $ui = useUiText();
  const [mode, setMode] = useState(initial.mode);
  const conditionLabelId = useId();
  const [rows, setRows] = useState<{ reviewer: ApprovalReviewer; step: string }[]>(() => initial.reviewers.map(reviewer => ({
    reviewer: { ...reviewer, title: reviewer.title?.trim() || $ui(defaultReviewerTitle(initial.mode)) },
    step: String(initial.number),
  })));
  const grouped = new Map(otherSteps.map(step => [step.number, step]));
  let validation = "";
  for (const row of rows) {
    const number = Number(row.step);
    if (!Number.isSafeInteger(number) || number < 1) {
      validation = $ui("Enter a positive whole number for each step.");
      break;
    }
    const minimum = row.reviewer.minimumLeaveDays;
    if (minimum !== undefined && (!Number.isFinite(minimum) || minimum < 0)) {
      validation = $ui("Enter zero or more leave days.");
      break;
    }
    const existing = grouped.get(number);
    if (existing && existing.mode !== mode) {
      validation = $ui("Step {{number}} already uses {{condition}}. Choose a different step number or match its condition.", { number, condition: existing.mode });
      break;
    }
    const { title, ...reviewer } = row.reviewer;
    const savedTitle = normalizeReviewerTitle(title, mode, $ui);
    const titledReviewer = savedTitle ? { ...reviewer, title: savedTitle } : reviewer;
    const reviewers = [...(existing?.reviewers ?? [])];
    reviewers.splice(number === initial.number && reviewerIndex !== undefined ? reviewerIndex : reviewers.length, 0, titledReviewer);
    grouped.set(number, { number, mode, reviewers });
  }
  const steps = numberApprovalSteps([...grouped.values()]);
  if (!validation && steps.length > 20) validation = $ui("An approval flow can contain up to 20 steps.");
  if (!validation && steps.some(step => step.reviewers.length > 20)) validation = $ui("A step can contain up to 20 reviewers.");
  if (!validation && requireApprovalStep && !steps.some(step => step.mode !== "CC")) validation = $ui("Add an AND or OR step to save this flow.");

  function handleModeChange(value: string) {
    const nextMode = value as ApprovalStep["mode"];
    setRows(current => current.map(item => ({
      ...item,
      reviewer: { ...item.reviewer, title: titleForStepModeChange(item.reviewer.title, mode, nextMode, $ui) },
    })));
    setMode(nextMode);
  }

  function addReviewer() {
    const used = new Set([...otherSteps.map(step => step.number), ...rows.map(row => Number(row.step))]);
    let number = initial.number;
    while (used.has(number) && number < Number.MAX_SAFE_INTEGER) number += 1;
    setRows([...rows, { reviewer: { type: "supervisor", title: $ui(defaultReviewerTitle(mode)) }, step: String(number) }]);
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[54rem] overflow-y-auto rounded-xl bg-card" aria-describedby={undefined}
        onCloseAutoFocus={restoreFocus && (event => { event.preventDefault(); restoreFocus(); })}>
        <DialogTitle className="pr-8 text-sm uppercase text-primary">{$ui(reviewerIndex !== undefined ? "Edit reviewer" : editing ? "Edit step" : "Add step")}</DialogTitle>
        <fieldset disabled={busy} className="min-w-0 space-y-4 border-y border-border py-4">
          <div className="grid items-center gap-x-4 gap-y-2 text-sm sm:grid-cols-[auto_minmax(0,1fr)]">
            <span id={conditionLabelId} className="whitespace-nowrap">
              {$ui("Approval condition")} <span className="text-destructive" aria-hidden="true">*</span>
            </span>
            <Select value={mode} disabled={busy} required onValueChange={handleModeChange}>
              <SelectTrigger aria-labelledby={conditionLabelId} className="h-11 rounded-lg bg-background px-4 shadow-none">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="z-[60] w-[var(--radix-select-trigger-width)] max-w-[var(--radix-select-content-available-width)] rounded-lg">
                <SelectItem value="AND" className="rounded-md py-3">{$ui("AND · All reviewer groups")}</SelectItem>
                <SelectItem value="OR" className="rounded-md py-3">{$ui("OR · Any reviewer group")}</SelectItem>
                <SelectItem value="CC" className="rounded-md py-3">{$ui("CC · Notify only")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2 border-t border-border pt-4">
            <h3 className="text-sm font-medium">{$ui("Reviewers")}</h3>
            <p className="text-xs text-muted-foreground">{$ui("Reviewers with the same step number share one approval condition.")}</p>
            <div className="grid gap-3 py-1">
              {rows.map((row, index) => (
                <ReviewerFields key={index} reviewer={row.reviewer} roles={roles} stepNumber={row.step} canRemove={rows.length > 1}
                  defaultTitle={$ui(defaultReviewerTitle(mode))}
                  onStepChange={step => setRows(current => current.map((item, i) => i === index ? { ...item, step } : item))}
                  onChange={reviewer => setRows(current => current.map((item, i) => i === index ? { ...item, reviewer } : item))}
                  remove={() => setRows(current => current.filter((_, i) => i !== index))} />
              ))}
            </div>
            {reviewerIndex === undefined && <div className="flex justify-end">
              <button type="button" className={primaryClass} disabled={rows.length >= 20} onClick={addReviewer}>{$ui("Add reviewer")}</button>
            </div>}
            {validation && <p role="alert" className="text-sm text-destructive">{validation}</p>}
          </div>
        </fieldset>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className={primaryClass} disabled={busy || Boolean(validation) || steps.some(hasMissingReviewerTarget)}
            onClick={() => onSave(steps)}>{$ui("Done")}</button>
          <button type="button" className={secondaryClass} disabled={busy} onClick={onClose}>{$ui("Cancel")}</button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
