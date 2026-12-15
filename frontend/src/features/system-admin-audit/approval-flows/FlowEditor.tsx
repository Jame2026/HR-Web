import { useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { LeaveFormSection } from "@/features/leave-holidays/leave/components/form/LeaveFormSection";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";
import { defaultReviewerTitle, numberApprovalSteps, reviewerTypeLabels, type ApprovalFlow, type ApprovalSettings, type ApprovalStep } from "./api";
import { inputClass, primaryClass, secondaryClass } from "./styles";
import { ApprovalStepDialog } from "./ApprovalStepDialog";
import { hasMissingReviewerTarget } from "./approvalStepHelpers";

/** New stage with one supervisor reviewer. */
const newApprovalStep = (mode: ApprovalStep["mode"]): ApprovalStep => ({ mode, reviewers: [{ type: "supervisor" }] });

/** Create / edit form for a flow: name, active flag and its steps. */
export function FlowEditor({ flow, roles, save, close, busy, defaultMode = "AND" }: {
  flow: ApprovalFlow; roles: ApprovalSettings["roles"]; save: (flow: ApprovalFlow) => void; close: () => void; busy: boolean;
  defaultMode?: "AND" | "OR";
}) {
  const $ui = useUiText();
  const [draft, setDraft] = useState(() => ({ ...flow, steps: numberApprovalSteps(flow.steps) }));
  const [editingIndex, setEditingIndex] = useState<number>();
  const [newStepMode, setNewStepMode] = useState<ApprovalStep["mode"]>("AND");
  const hasApprovalStep = draft.steps.some(step => step.mode !== "CC");
  const canSave = hasApprovalStep && !draft.steps.some(hasMissingReviewerTarget) && !busy;

  function addStep(mode: ApprovalStep["mode"]) {
    setNewStepMode(mode);
    setEditingIndex(draft.steps.length);
  }

  const moveStage = (index: number, offset: number) => setDraft(current => {
    const steps = [...current.steps];
    const target = index + offset;
    const currentStep = steps[index];
    const targetStep = steps[target];
    steps[index] = { ...targetStep, number: currentStep.number };
    steps[target] = { ...currentStep, number: targetStep.number };
    return { ...current, steps };
  });

  return (
    <>
      <form className="space-y-5" onSubmit={event => { event.preventDefault(); if (canSave) save(draft); }}>
        <header className="flex items-center gap-4 border-b border-border pb-4">
          <button type="button" className={secondaryClass} disabled={busy} onClick={close}>
            <i className="ri-arrow-left-s-line mr-1" aria-hidden="true" />{$ui("Back")}
          </button>
          <h2 className="text-lg font-semibold">{$ui(flow.id ? "Edit Approval Flow" : "Create Approval Flow")}</h2>
        </header>
        <LeaveFormSection title="Approval Flow Info">
          <fieldset disabled={busy} className="space-y-4">
            <FieldRow label="Flow Name" required htmlFor="approval-flow-name">
              <input id="approval-flow-name" className={inputClass} required maxLength={120} value={draft.name}
                onChange={event => setDraft({ ...draft, name: event.target.value })} />
            </FieldRow>
            <FieldRow label="Active" htmlFor="approval-flow-active">
              <input id="approval-flow-active" type="checkbox" checked={draft.is_active} onChange={event => setDraft({ ...draft, is_active: event.target.checked })} />
            </FieldRow>
          </fieldset>
        </LeaveFormSection>
        <LeaveFormSection title="Approval Steps">
          <div className="mb-3 flex flex-wrap justify-end gap-2">
            <button type="button" className={secondaryClass} disabled={busy || draft.steps.length >= 20} onClick={() => addStep(defaultMode)}>
              <i className="ri-add-line mr-1" aria-hidden="true" />{$ui("Add step")}
            </button>
            <button type="button" className={secondaryClass} disabled={busy || draft.steps.length >= 20} onClick={() => addStep("CC")}>
              <i className="ri-mail-add-line mr-1" aria-hidden="true" />{$ui("Add CC step")}
            </button>
          </div>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50">
                <tr>
                  {["Step", "Approval condition", "Flow title", "Reviewers"].map(label => <th scope="col" key={label} className="p-3">{$ui(label)}</th>)}
                  <th scope="col" className="p-3 text-right">{$ui("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {draft.steps.map((step, index) => (
                  <tr key={index}>
                    <td className="p-3 tabular-nums">{step.number}</td>
                    <td className="p-3 font-medium">{step.mode}</td>
                    <td className="p-3">{step.reviewers.map((reviewer, reviewerIndex) => (
                      <div key={reviewerIndex}>{$ui(reviewer.title || defaultReviewerTitle(step.mode))}</div>
                    ))}</td>
                    <td className="p-3">{step.reviewers.map((reviewer, reviewerIndex) => (
                      <div key={reviewerIndex}>{reviewer.type === "role"
                        ? roles.find(role => role.id === reviewer.target)?.name || $ui(reviewerTypeLabels.role)
                        : $ui(reviewerTypeLabels[reviewer.type])}</div>
                    ))}</td>
                    <td className="p-3">
                      <div className="flex justify-end gap-1">
                        <button type="button" className={secondaryClass} disabled={busy} onClick={() => setEditingIndex(index)} aria-label={$ui("Edit step")}><i className="ri-pencil-line" aria-hidden="true" /></button>
                        <button type="button" className={secondaryClass} disabled={busy || index === 0} onClick={() => moveStage(index, -1)} aria-label={$ui("Move step up")}><i className="ri-arrow-up-line" aria-hidden="true" /></button>
                        <button type="button" className={secondaryClass} disabled={busy || index === draft.steps.length - 1} onClick={() => moveStage(index, 1)} aria-label={$ui("Move step down")}><i className="ri-arrow-down-line" aria-hidden="true" /></button>
                        <button type="button" className={secondaryClass} disabled={busy} onClick={() => setDraft({ ...draft, steps: draft.steps.filter((_, i) => i !== index) })} aria-label={$ui("Remove step")}><i className="ri-delete-bin-line" aria-hidden="true" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!draft.steps.length && <tr><td colSpan={5} className="p-5 text-center text-muted-foreground">{$ui("No records found")}</td></tr>}
              </tbody>
            </table>
          </div>
          {!hasApprovalStep && <p className="mt-3 text-xs text-muted-foreground">{$ui("Add an AND or OR step to save this flow.")}</p>}
        </LeaveFormSection>
        <div className="flex gap-2">
          <button className={primaryClass} disabled={!canSave}>{$ui("Save")}</button>
          <button type="button" className={secondaryClass} disabled={busy} onClick={close}>{$ui("Cancel")}</button>
        </div>
      </form>
      {editingIndex !== undefined && <ApprovalStepDialog key={editingIndex}
        editing={editingIndex < draft.steps.length}
        initial={draft.steps[editingIndex] || { ...newApprovalStep(newStepMode), number: (draft.steps.at(-1)?.number ?? 0) + 1 }}
        roles={roles} otherSteps={draft.steps.filter((_, index) => index !== editingIndex)}
        onSave={steps => { setDraft(current => ({ ...current, steps })); setEditingIndex(undefined); }}
        onClose={() => setEditingIndex(undefined)} />}
    </>
  );
}
