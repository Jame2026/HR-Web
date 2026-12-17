import { useUiText } from "@/hooks/useUiText";
import { approvalApi } from "./api";
import { numberApprovalSteps } from "./reviewerTitles";
import { removeReviewerFromStep } from "./approvalStepHelpers";
import { FlowStepsTable } from "./FlowStepsTable";
import type { RemoveAction, SaveAction } from "./settingsActions";
import { primaryClass, secondaryClass } from "./styles";
import type { ApprovalFlow, ApprovalSettings, NumberedApprovalStep } from "./types";

/** The step dialog's target: a flow, plus the step and reviewer when editing one; `triggerId` gets focus back on close. */
export type StepDialogTarget = { flow: ApprovalFlow; step?: NumberedApprovalStep; reviewerIndex?: number; triggerId: string };

type Props = {
  settings: ApprovalSettings;
  busy: boolean;
  /** True when the URL asks to edit a flow that does not exist. */
  flowNotFound: boolean;
  onCreate: () => void;
  onEdit: (flow: ApprovalFlow) => void;
  openStepDialog: (target: StepDialogTarget) => void;
  mutate: SaveAction;
  remove: RemoveAction;
};

/** Flows tab: one card per approval flow, with edit, deactivate and delete actions and its steps table. */
export function FlowsTab({ settings, busy, flowNotFound, onCreate, onEdit, openStepDialog, mutate, remove }: Props) {
  const $ui = useUiText();

  /** Removes one reviewer from a flow and saves the flow, after a confirmation. */
  async function deleteReviewer(flow: ApprovalFlow, step: NumberedApprovalStep, index: number) {
    const steps = removeReviewerFromStep(numberApprovalSteps(flow.steps), step.number, index);
    await remove(() => approvalApi.saveSteps(flow, steps), $ui("Delete this reviewer?"), $ui("Approval flow saved"));
  }

  return (
    <div className="space-y-3">
      {flowNotFound && <p role="alert" className="text-sm text-destructive">{$ui("Approval flow not found")}</p>}
      <div className="flex justify-end">
        <button type="button" id="create-approval-flow" className={primaryClass} disabled={busy} onClick={onCreate}>{$ui("Create Approval Flow")}</button>
      </div>
      {settings.flows.map(row => (
        <section key={row.id} aria-labelledby={`flow-name-${row.id}`} className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id={`flow-name-${row.id}`} className="text-sm font-semibold">{row.name}</h2>
              <span className="rounded bg-muted px-2 py-0.5 text-xs text-muted-foreground">{$ui(row.is_active ? "Active" : "Inactive")}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button className={secondaryClass} disabled={busy} onClick={() => onEdit(row)}>{$ui("Edit")}</button>
              {row.is_active && <button className={secondaryClass} disabled={busy} onClick={() => void mutate(() => approvalApi.saveFlow({ ...row, is_active: false }), $ui("Approval flow deactivated"))}>{$ui("Deactivate")}</button>}
              <button className={secondaryClass} disabled={busy} onClick={() => void remove(() => approvalApi.deleteFlow(row.id!), $ui("Delete this approval flow?"), $ui("Approval flow deleted"))}>{$ui("Delete")}</button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <FlowStepsTable flow={row} settings={settings} busy={busy}
              onAddStep={triggerId => openStepDialog({ flow: row, triggerId })}
              onEditReviewer={(step, reviewerIndex, triggerId) => openStepDialog({ flow: row, step, reviewerIndex, triggerId })}
              onDeleteReviewer={(step, reviewerIndex) => void deleteReviewer(row, step, reviewerIndex)} />
          </div>
        </section>
      ))}
      {!settings.flows.length && <p className="rounded-xl border border-border bg-card p-5 text-center text-sm text-muted-foreground">{$ui("No approval flows configured")}</p>}
    </div>
  );
}
