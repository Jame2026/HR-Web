import { useEffect, useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { usePermissions } from "@/features/auth";
import { confirmAction } from "@/shared/components/ui/confirmation";
import { approvalApi, numberApprovalSteps, type ApprovalAssignment, type ApprovalSettings } from "./api";
import { removeReviewerFromStep } from "./approvalStepHelpers";
import { RequestAccessTab } from './RequestAccessTab';
import { ApprovalModulesTab } from "./ApprovalModulesTab";
import { ApprovalStepDialog } from "./ApprovalStepDialog";
import { AssignmentDetailsDialog } from "./AssignmentDetailsDialog";
import { AssignmentEditor } from "./AssignmentEditor";
import { AssignmentsTab } from "./AssignmentsTab";
import { CreateFlowDialog } from "./CreateFlowDialog";
import { FlowEditor } from "./FlowEditor";
import { FlowsTab, type StepDialogTarget } from "./FlowsTab";
import type { RemoveAction, SaveAction } from "./settingsActions";
import { primaryClass, secondaryClass } from "./styles";
import { useApprovalSettingsUrl, type SettingsTab } from "./useApprovalSettingsUrl";

const tabs: [SettingsTab, string][] = [["flows", "Flows"], ["assignments", "Assignments"], ["modules", "Modules"], ["reviewers", "Reviewers"]];

/** Approval Flows settings: Flows, Assignments and Modules tabs, with the open tab and editor kept in the URL. */
function ApprovalFlowsSettings() {
  const $ui = useUiText();
  const [settings, setSettings] = useState<ApprovalSettings>();
  const url = useApprovalSettingsUrl(settings);
  const [choosingCondition, setChoosingCondition] = useState(false);
  const [stepDialog, setStepDialog] = useState<StepDialogTarget>();
  const [viewedAssignment, setViewedAssignment] = useState<ApprovalAssignment>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const flowSteps = stepDialog ? numberApprovalSteps(stepDialog.flow.steps) : [];
  const editingStep = stepDialog?.step;
  const editingIndex = stepDialog?.reviewerIndex;

  useEffect(() => {
    let active = true;
    void approvalApi.getSettings().then(value => { if (active) setSettings(value); }).catch((cause: Error) => { if (active) setError(cause.message); });
    return () => { active = false; };
  }, []);

  /** Clears the error and status messages before the user moves on. */
  function clearMessages() {
    setError("");
    setStatus("");
  }

  /** Opens or closes the flow editor. */
  function setFlowForm(...args: Parameters<typeof url.setFlowForm>) {
    clearMessages();
    url.setFlowForm(...args);
  }

  /** Switches tab; does nothing when it is already open. */
  function selectTab(nextTab: SettingsTab) {
    if (nextTab === url.tab) return;
    clearMessages();
    url.selectTab(nextTab);
  }

  /** Opens or closes the assignment editor: "new" for a blank one. */
  const setAssignment = (row: ApprovalAssignment | undefined) => url.setEditorParam("assignment", row ? row.id || "new" : null);

  /** Opens the step dialog for adding a step or editing one reviewer. */
  function openStepDialog(target: StepDialogTarget) {
    clearMessages();
    setStepDialog(target);
  }

  const mutate: SaveAction = async (action, message, onSaved) => {
    setBusy(true);
    clearMessages();
    try {
      await action();
      onSaved?.();
      url.closeEditors();
      setStatus(message);
      setSettings(await approvalApi.getSettings());
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : $ui("Unable to save changes"));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const remove: RemoveAction = async (action, question, message) => {
    if (await confirmAction(question)) await mutate(action, message);
  };

  /** The open tab's content: a list, or the editor the URL asks for. */
  function renderTab(settings: ApprovalSettings) {
    if (url.tab === "reviewers") return <RequestAccessTab />;
    if (url.tab === "modules") {
      return <ApprovalModulesTab editing={url.moduleParam} setEditing={value => url.setEditorParam("module", value)}
        modules={settings.approvalModules} moduleChoices={settings.moduleChoices} busy={busy} mutate={mutate} remove={remove} />;
    }
    if (url.tab === "flows") {
      const closeFlowForm = () => setFlowForm(null, { replace: true });
      return url.flow
        ? <FlowEditor key={url.flow.id || url.createCondition} flow={url.flow} roles={settings.roles} busy={busy}
          defaultMode={url.form === "create" ? url.createCondition : "AND"} close={closeFlowForm}
          save={value => void mutate(() => approvalApi.saveFlow(value), $ui("Approval flow saved"), closeFlowForm)} />
        : <FlowsTab settings={settings} busy={busy} flowNotFound={url.form === "edit"}
          onCreate={() => setChoosingCondition(true)} onEdit={flow => setFlowForm("edit", { id: flow.id })}
          openStepDialog={openStepDialog} mutate={mutate} remove={remove} />;
    }
    return url.assignment
      ? <AssignmentEditor key={url.assignment.id || "new"} assignment={url.assignment} settings={settings} busy={busy} close={() => setAssignment(undefined)}
        save={(item, modules) => void mutate(() => approvalApi.saveAssignment(item, modules), $ui(modules.length > 1 ? "Approval assignments saved" : "Approval assignment saved"))} />
      : <AssignmentsTab settings={settings} busy={busy} onCreate={() => url.setEditorParam("assignment", "new")}
        onView={setViewedAssignment} onEdit={setAssignment} mutate={mutate} remove={remove} />;
  }

  return <div className="space-y-5">
    <h1 className="text-2xl font-bold text-foreground">{$ui("Approval Flows")}</h1>
    <div className="flex flex-wrap gap-2 border-b border-border pb-3" aria-label={$ui("Approval flow settings")}>
      {tabs.map(([key, label]) => (
        <button key={key} type="button" className={url.tab === key ? primaryClass : secondaryClass} aria-pressed={url.tab === key}
          disabled={busy} onClick={() => selectTab(key)}>{$ui(label)}</button>
      ))}
    </div>
    {error && !stepDialog && <p role="alert" className="rounded-lg border border-destructive/30 p-3 text-sm text-destructive">{error}</p>}
    {status && <p role="status" className="text-sm text-muted-foreground">{status}</p>}
    {!settings && !error && <p role="status" className="text-sm text-muted-foreground">{$ui("Loading...")}</p>}
    {settings && renderTab(settings)}
    {settings && stepDialog && (
      <ApprovalStepDialog
        initial={editingStep && editingIndex !== undefined ? { ...editingStep, reviewers: [editingStep.reviewers[editingIndex]] } : {
          number: (flowSteps.at(-1)?.number ?? 0) + 1,
          mode: flowSteps.find(step => step.mode !== "CC")?.mode ?? "AND",
          reviewers: [{ type: "supervisor" }],
        }}
        otherSteps={editingStep && editingIndex !== undefined ? removeReviewerFromStep(flowSteps, editingStep.number, editingIndex) : flowSteps}
        roles={settings.roles}
        busy={busy}
        error={error}
        reviewerIndex={editingIndex}
        requireApprovalStep
        restoreFocus={() => (document.getElementById(stepDialog.triggerId) ?? document.getElementById(`add-flow-step-${stepDialog.flow.id}`))?.focus()}
        onClose={() => { setStepDialog(undefined); setError(""); }}
        onSave={steps => void mutate(
          () => approvalApi.saveSteps(stepDialog.flow, steps),
          $ui("Approval flow saved"),
          () => setStepDialog(undefined),
        )}
      />
    )}
    <CreateFlowDialog open={choosingCondition} onOpenChange={setChoosingCondition}
      onChoose={condition => { setChoosingCondition(false); setFlowForm("create", { condition }); }} />
    {settings && viewedAssignment && (
      <AssignmentDetailsDialog assignment={viewedAssignment} settings={settings} onClose={() => setViewedAssignment(undefined)} />
    )}
  </div>;
}

/** Approval Flows page; only Super Admins can open it. */
export default function ApprovalFlowsPage() {
  const $ui = useUiText();
  const { isSuperAdmin, loading } = usePermissions();
  return (
    <div className="px-4 pb-10 pt-6 sm:px-6 lg:px-8 lg:pt-8">
      {loading ? <p role="status">{$ui("Loading...")}</p>
        : isSuperAdmin ? <ApprovalFlowsSettings />
        : <p role="alert">{$ui("Access Denied")}</p>}
    </div>
  );
}
