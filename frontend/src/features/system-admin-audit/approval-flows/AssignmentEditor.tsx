import { useEffect, useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { SearchableSelect } from "@/components/SearchableSelect";
import { OrgMultiSelectDropdown } from "@/features/leave-holidays/leave/components/settings/approval-flow/OrgMultiSelectDropdown";
import { approvalApi, assignmentScopeLabels, type ApprovalAssignment, type ApprovalFlow, type AssignmentScope, type ApprovalSettings } from "./api";
import { inputClass, primaryClass, secondaryClass, moduleCardClass } from "./styles";

/** Trimmed, de-duplicated scope choices without blanks or "All". */
function uniqueScopeChoices(values: string[]) {
  const seen = new Set(["", "all"]);
  return values.map(value => value.trim()).filter(value => {
    const name = value.toLowerCase();
    if (seen.has(name)) return false;
    seen.add(name);
    return true;
  });
}

/** Create / edit form for an assignment: flow, module(s), order and scope filters. */
export function AssignmentEditor({ assignment, settings, save, close, busy }: {
  assignment: ApprovalAssignment; settings: ApprovalSettings; save: (item: ApprovalAssignment, modules: ApprovalAssignment["module"][]) => void; close: () => void; busy: boolean;
}) {
  const $ui = useUiText();
  const [draft, setDraft] = useState(assignment);
  /** Name, with the flow's AND/OR condition and step count underneath; inactive flows get a badge. */
  const flowOption = (flow: ApprovalFlow) => {
    const approvalSteps = flow.steps.filter(step => step.mode !== "CC");
    const modes = [...new Set(approvalSteps.map(step => step.mode))].join(" + ");
    const stepCount = `${approvalSteps.length} ${$ui(approvalSteps.length === 1 ? "step" : "steps")}`;
    return {
      value: flow.id ?? "",
      label: flow.name,
      sublabel: [modes, stepCount, flow.steps.some(step => step.mode === "CC") && "CC"].filter(Boolean).join(" · "),
      ...(!flow.is_active && { badge: $ui("Inactive") }),
    };
  };
  const moduleOptions = Object.entries(settings.modules) as [ApprovalAssignment["module"], string][];
  const [modules, setModules] = useState<ApprovalAssignment["module"][]>(() => settings.modules[assignment.module] ? [assignment.module] : []);
  const selectedModules = modules.filter(code => settings.modules[code]);
  const isEditing = Boolean(assignment.id);
  const allSelected = moduleOptions.length > 0 && selectedModules.length === moduleOptions.length;
  const [scopeOptions, setScopeOptions] = useState<Record<AssignmentScope, string[]>>();
  const [scopeLoadFailed, setScopeLoadFailed] = useState(false);
  const [scopeLoadAttempt, setScopeLoadAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void approvalApi.loadScopeOptions()
      .then(options => { if (active) setScopeOptions(options); })
      .catch(() => { if (active) setScopeLoadFailed(true); });
    return () => { active = false; };
  }, [scopeLoadAttempt]);

  return <form className="space-y-5 rounded-xl border border-border bg-card p-5" onSubmit={event => {
    event.preventDefault();
    if (scopeOptions && !busy && selectedModules.length) save(draft, selectedModules);
  }}>
    <h2 className="text-lg font-semibold">{$ui(assignment.id ? "Edit Assignment" : "Assign Approval Flow")}</h2>
    <fieldset disabled={busy} className="space-y-4">
      <div className="space-y-1 text-sm">
        <span>{$ui("Approval Flow")}</span>
        <SearchableSelect
          value={draft.flow_id}
          required
          buttonClassName="h-10"
          placeholder={$ui("Select a flow")}
          searchPlaceholder={$ui("Search flows...")}
          options={settings.flows.map(flowOption)}
          onChange={flow_id => setDraft({ ...draft, flow_id })}
        />
      </div>
      <fieldset className="min-w-0">
        <legend className="text-sm font-medium">{$ui(isEditing ? "Module" : "Modules")}</legend>
        {!isEditing && (
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">{$ui("The same flow, order, and scope apply to each selected module.")}</p>
            <button type="button" className="ml-auto rounded-md px-2 py-1 text-xs font-semibold text-primary hover:bg-accent disabled:opacity-50"
              disabled={!moduleOptions.length}
              onClick={() => setModules(allSelected ? [] : moduleOptions.map(([code]) => code))}>
              {$ui(allSelected ? "Clear selection" : "Select all")}
            </button>
          </div>
        )}
        <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {moduleOptions.map(([code, label]) => (
            <label key={code} className={moduleCardClass}>
              <input type={isEditing ? "radio" : "checkbox"} name={isEditing ? "module" : undefined}
                checked={selectedModules.includes(code)} className="size-4 shrink-0 accent-primary"
                onChange={event => {
                  const checked = event.target.checked;
                  setModules(current => isEditing ? [code] : checked ? [...current, code] : current.filter(value => value !== code));
                }} />
              {$ui(label)}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block space-y-1 text-sm"><span>{$ui("Order")}</span><input className={inputClass} type="number" min="1" max="10000" required value={draft.priority || ""} onChange={event => setDraft({ ...draft, priority: Number(event.target.value) })} /></label>
      <p className="text-xs text-muted-foreground">{$ui("1 is checked first. The first assignment that matches the employee is used.")}</p>
      {scopeOptions ? (
        <div className="grid gap-3 sm:grid-cols-2" onKeyDown={event => {
          if (event.key === "Enter" && event.target instanceof HTMLInputElement) event.preventDefault();
        }}>
          {(Object.entries(assignmentScopeLabels) as [AssignmentScope, string][]).map(([key, label]) => {
            const values = draft[key] ?? [];
            const selected = values.some(value => value.trim().toLowerCase() === "all") ? [] : values;
            const labelId = `approval-assignment-${key}`;
            return (
              <div key={key} role="group" aria-labelledby={labelId} className="min-w-0 space-y-1 text-sm">
                <span id={labelId}>{$ui(label)}</span>
                <OrgMultiSelectDropdown
                  value={selected}
                  options={["All", ...uniqueScopeChoices([...selected, ...scopeOptions[key]])]}
                  onChange={values => setDraft(current => ({ ...current, [key]: values.includes("All") ? [] : values }))}
                  placeholder="All"
                />
              </div>
            );
          })}
        </div>
      ) : scopeLoadFailed ? (
        <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm text-destructive">{$ui("Unable to load organization options.")}</p>
          <button type="button" className={secondaryClass} onClick={() => {
            setScopeLoadFailed(false);
            setScopeLoadAttempt(attempt => attempt + 1);
          }}>{$ui("Try again")}</button>
        </div>
      ) : <p role="status" className="text-sm text-muted-foreground">{$ui("Loading...")}</p>}
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.is_active} onChange={event => setDraft({ ...draft, is_active: event.target.checked })} />{$ui("Active")}</label>
    </fieldset>
    <div className="flex gap-2"><button className={primaryClass} disabled={busy || !scopeOptions || !selectedModules.length}>{$ui("Save")}</button><button type="button" className={secondaryClass} disabled={busy} onClick={close}>{$ui("Cancel")}</button></div>
  </form>;
}
