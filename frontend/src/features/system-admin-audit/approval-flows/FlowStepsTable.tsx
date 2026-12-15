import { Fragment } from "react";
import { useUiText } from "@/hooks/useUiText";
import { defaultReviewerTitle, numberApprovalSteps } from "./reviewerTitles";
import { conditionBetweenSteps } from "./approvalStepHelpers";
import { approvalReviewerName } from "./settingsNames";
import { secondaryClass } from "./styles";
import type { ApprovalFlow, ApprovalSettings, NumberedApprovalStep } from "./types";

type Props = {
  flow: ApprovalFlow;
  settings: ApprovalSettings;
  busy: boolean;
  /** Opens the step dialog; `triggerId` is the button that gets focus back when it closes. */
  onAddStep: (triggerId: string) => void;
  onEditReviewer: (step: NumberedApprovalStep, reviewerIndex: number, triggerId: string) => void;
  onDeleteReviewer: (step: NumberedApprovalStep, reviewerIndex: number) => void;
};

/** One flow's reviewers as table rows, with the AND / OR / CC condition drawn between steps. */
export function FlowStepsTable({ flow, settings, busy, onAddStep, onEditReviewer, onDeleteReviewer }: Props) {
  const $ui = useUiText();
  const addStepId = `add-flow-step-${flow.id}`;
  const rows = numberApprovalSteps(flow.steps).flatMap(step => step.reviewers.map((reviewer, reviewerIndex) => ({
    step, reviewer, reviewerIndex, key: `${step.number}-${reviewerIndex}`,
  })));
  const approverCount = rows.filter(item => item.step.mode !== "CC").length;

  return (
    <table className="w-full min-w-[62rem] text-left text-sm" aria-labelledby={`flow-name-${flow.id}`}>
      <thead className="bg-muted/50">
        <tr>
          <th scope="col" className="w-16 p-3">{$ui("No.", { context: "row_number" })}</th>
          <th scope="col" className="w-48 p-3">{$ui("Flow title")}</th>
          <th scope="col" className="p-3">{$ui("Approvers & CC")}</th>
          <th scope="col" className="w-48 p-3 text-center">{$ui("Approval condition")}</th>
          <th scope="col" className="w-24 p-3 text-center">{$ui("Condition")}</th>
          <th scope="col" className="w-16 p-3">{$ui("Step")}</th>
          <th scope="col" className="w-32 p-3 text-center">{$ui("Display in print")}</th>
          <th scope="col" className="w-px px-3 text-right print:hidden">
            <button type="button" id={addStepId} className={`${secondaryClass} whitespace-nowrap`}
              disabled={busy || flow.steps.length >= 20} onClick={() => onAddStep(addStepId)}>
              <i className="ri-add-line mr-1" aria-hidden="true" />{$ui("Add step")}
            </button>
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ step, reviewer, reviewerIndex, key }, index) => {
          const previous = rows[index - 1]?.step;
          const isCc = step.mode === "CC";
          const before = isCc && previous?.number !== step.number
            ? "CC"
            : conditionBetweenSteps(previous, step);
          const after = conditionBetweenSteps(step, rows[index + 1]?.step);
          const canDelete = isCc || approverCount > 1;
          const editId = `edit-reviewer-${flow.id}-${key}`;
          return (
            <Fragment key={key}>
              {before && (
                <tr className="print:hidden">
                  <td colSpan={3} className="p-0 align-middle before:block before:h-px before:bg-border" />
                  <td className="p-0 align-middle">
                    <div className="flex items-center gap-2 before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
                      <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${isCc ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary"}`}>
                        {isCc ? $ui("CC · Notify only") : before}
                      </span>
                    </div>
                  </td>
                  <td colSpan={4} className="p-0 align-middle before:block before:h-px before:bg-border" />
                </tr>
              )}
              <tr className={`${index > 0 && !before ? "border-t border-border" : ""} ${reviewer.displayInPrint === false ? "print:hidden" : "print:border-t"}`}>
                <td className="p-3 tabular-nums">{index + 1}</td>
                <td className="break-words p-3">{$ui(reviewer.title || defaultReviewerTitle(step.mode))}</td>
                <td className="break-words p-3">{approvalReviewerName(settings, reviewer, $ui)}</td>
                <td className="p-3 text-center">
                  <span className="print:hidden">{!isCc && before !== step.mode && after !== step.mode && step.mode}</span>
                  <span className="hidden print:inline">{isCc ? $ui("CC · Notify only") : step.mode}</span>
                </td>
                <td className="p-3 text-center tabular-nums">&gt;={reviewer.minimumLeaveDays ?? 0}</td>
                <td className="p-3 tabular-nums">{step.number}</td>
                <td className="p-3 text-center">
                  {reviewer.displayInPrint === false ? "—" : <><i className="ri-check-line" aria-hidden="true" /><span className="sr-only">{$ui("Yes")}</span></>}
                </td>
                <td className="px-3 print:hidden">
                  <div className="flex justify-end gap-1">
                    <button type="button" id={editId} className="size-8 rounded-md hover:bg-accent disabled:opacity-50"
                      disabled={busy} aria-label={$ui("Edit reviewer")} title={$ui("Edit reviewer")}
                      onClick={() => onEditReviewer(step, reviewerIndex, editId)}>
                      <i className="ri-pencil-line" aria-hidden="true" />
                    </button>
                    <button type="button" className="size-8 rounded-md hover:bg-accent hover:text-destructive disabled:opacity-50"
                      disabled={busy || !canDelete} aria-label={$ui("Delete reviewer")}
                      title={$ui(canDelete ? "Delete reviewer" : "Add an AND or OR step to save this flow.")}
                      onClick={() => onDeleteReviewer(step, reviewerIndex)}>
                      <i className="ri-delete-bin-line" aria-hidden="true" />
                    </button>
                  </div>
                </td>
              </tr>
            </Fragment>
          );
        })}
        {!flow.steps.length && <tr><td colSpan={8} className="p-5 text-center text-muted-foreground">{$ui("No records found")}</td></tr>}
      </tbody>
    </table>
  );
}
