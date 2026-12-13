import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { useUiText } from "@/hooks/useUiText";
import { api } from "@/shared/lib/apiClient";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { confirmAction } from "@/shared/components/ui/confirmation";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";
import { OrgMultiSelectDropdown } from "@/features/leave-holidays/leave/components/settings/approval-flow/OrgMultiSelectDropdown";
import { LeaveFormShell } from "@/features/leave-holidays/leave/components/form/LeaveFormShell";
import { LeaveFormSection } from "@/features/leave-holidays/leave/components/form/LeaveFormSection";
import { timeRequestApprovalStorage, type TimeRequestApprovalGroup, type TimeRequestFlowStep } from "../../services/timeRequestApprovalService";
import type { Employee } from "../../types";
import { TimeRequestFlowStepDialog, TimeRequestFlowSteps } from "./TimeRequestFlowSteps";

const scopeFields = [
  ["businessUnit", "Business Unit", "ri-building-line", "All BU"],
  ["site", "Site", "ri-map-pin-line", "All Sites"],
  ["department", "Department", "ri-building-2-line", "All Departments"],
  ["position", "Position", "ri-briefcase-line", "All Positions"],
  ["employeeType", "Employee Type", "ri-user-line", "All Employee Types"],
] as const;
type ScopeKey = typeof scopeFields[number][0];
type ScopeOptions = Record<ScopeKey, string[]>;
type NamedReference = { name: string; company_name?: string | null };
const unique = (options: (string | null | undefined)[]) => [...new Set(options.filter((value): value is string => Boolean(value?.trim())))].sort();
const emptyGroup: TimeRequestApprovalGroup = { id: "", flowName: "", sortOrder: 15, businessUnit: [], site: [], department: [], position: [], employeeType: [], steps: [] };

function coversAllBusinessUnits(selected: string[], available: string[]) {
  const selectedNames = new Set(selected.map(value => value.trim().toLowerCase()));
  return selectedNames.has("all")
    || (available.length > 0 && available.every(value => selectedNames.has(value.trim().toLowerCase())));
}

function ScopeSummary({ group }: { group: TimeRequestApprovalGroup }) {
  const $ui = useUiText();
  return (
    <div className="flex flex-wrap items-center gap-4 border-t border-border bg-muted/40 px-4 py-3 text-xs font-semibold">
      <span>{$ui("Apply To:")}</span>
      {scopeFields.slice(1).map(([key, label]) => (
        <span key={key} className="flex items-center gap-1.5">{$ui(label)}
          <span className="rounded-full border border-border bg-muted px-2 py-0.5 font-normal text-muted-foreground">{group[key].join(", ") || $ui("All")}</span>
        </span>
      ))}
    </div>
  );
}

function ApprovalGroupEditor({ group, employees, businessUnits, save, back, busy, error }: {
  group: TimeRequestApprovalGroup;
  employees: Employee[];
  businessUnits: string[];
  save: (value: TimeRequestApprovalGroup) => Promise<void>;
  back: () => void;
  busy: boolean;
  error: string;
}) {
  const $ui = useUiText();
  const [draft, setDraft] = useState(group);
  const [editingStep, setEditingStep] = useState<TimeRequestFlowStep | "new" | null>(null);
  const [references, setReferences] = useState<Partial<ScopeOptions>>({});

  useEffect(() => {
    let active = true;
    const requests = [
      ["site", "work-locations"], ["department", "departments"], ["position", "positions"],
    ] as const;
    for (const [key, suffix] of requests) {
      void api.get<NamedReference[]>(`/reference/${suffix}`).then(rows => {
        if (active) setReferences(current => ({ ...current, [key]: rows.map(row => row.company_name || row.name) }));
      }).catch(() => {});
    }
    return () => { active = false; };
  }, []);

  const scopeOptions: ScopeOptions = {
    businessUnit: unique([...businessUnits, ...draft.businessUnit]),
    site: unique([...(references.site ?? []), ...draft.site, ...employees.map(employee => employee.site)]),
    department: unique([...(references.department ?? []), ...draft.department, ...employees.map(employee => employee.department)]),
    position: unique([...(references.position ?? []), ...draft.position, ...employees.map(employee => employee.position)]),
    employeeType: unique([...draft.employeeType, ...employees.map(employee => employee.employment_type)]),
  };

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!busy) await save({ ...draft, flowName: draft.flowName.trim() });
  };

  return (
    <>
      <LeaveFormShell title={group.id ? "Edit Time Request Approval Flow Group" : "Create Time Request Approval Flow Group"} onBack={() => { if (!editingStep && !busy) back(); }} onSubmit={submit} isSuperAdmin={false}>
        <LeaveFormSection title="TIME REQUEST APPROVAL FLOW GROUP INFO">
          <div className="space-y-3">
            <FieldRow label={$ui("Flow Name")} required><Input required maxLength={120} placeholder={$ui("e.g. UNI Holding Approval Flow")} value={draft.flowName} onChange={event => setDraft(current => ({ ...current, flowName: event.target.value }))} /></FieldRow>
            <FieldRow label={$ui("Sort Order")} required><Input type="number" min={1} max={10000} required value={draft.sortOrder} onChange={event => setDraft(current => ({ ...current, sortOrder: Number(event.target.value) }))} /></FieldRow>
          </div>
        </LeaveFormSection>
        <LeaveFormSection title="APPROVAL FLOW INFO">
          <div className="space-y-3">
            {scopeFields.map(([key, label, , allLabel]) => {
              const allValue = key === "businessUnit" ? $ui(allLabel) : "All";
              const allSelected = draft[key].includes("All");
              return (
                <FieldRow key={key} label={$ui(label)}>
                  <OrgMultiSelectDropdown
                    value={allSelected ? [allValue] : draft[key]}
                    options={[{ label: allLabel, value: allValue }, ...scopeOptions[key].filter(value => value.trim().toLowerCase() !== "all" && value !== allValue)]}
                    placeholder={$ui(key === "businessUnit" ? "Select Business Unit / Company" : "Select")}
                    onChange={values => {
                      const next = !allSelected && values.includes(allValue) ? ["All"] : values.filter(value => value !== allValue);
                      setDraft(current => ({ ...current, [key]: key === "businessUnit" ? next : values }));
                    }}
                  />
                </FieldRow>
              );
            })}
          </div>
        </LeaveFormSection>
        <LeaveFormSection title="APPROVAL STEPS">
          <div className="overflow-hidden rounded-xl border border-border">
            <TimeRequestFlowSteps steps={draft.steps} disabled={busy} onAdd={() => setEditingStep("new")} onEdit={setEditingStep} onRemove={step => setDraft(current => ({ ...current, steps: current.steps.filter(item => item.id !== step.id) }))} />
            <ScopeSummary group={draft} />
          </div>
        </LeaveFormSection>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="submit" disabled={busy}>{$ui(busy ? "Saving..." : "Save")}</Button>
          <Button type="button" variant="outline" onClick={back} disabled={busy}>{$ui("Discard")}</Button>
        </div>
      </LeaveFormShell>
      {editingStep && <TimeRequestFlowStepDialog initialStep={editingStep === "new" ? undefined : editingStep} number={Math.max(0, ...draft.steps.map(step => step.step)) + 1} employees={employees}
        close={() => setEditingStep(null)} save={step => {
          setDraft(current => ({ ...current, steps: current.steps.some(item => item.id === step.id) ? current.steps.map(item => item.id === step.id ? step : item) : [...current.steps, step] }));
          setEditingStep(null);
        }} />}
    </>
  );
}

export function TimeRequestApprovalFlow({ employees, onEditorChange }: { employees: Employee[]; onEditorChange: (editing: boolean) => void }) {
  const $ui = useUiText();
  const [groups, setGroups] = useState<TimeRequestApprovalGroup[] | null>(null);
  const [approvalEmployees, setApprovalEmployees] = useState<Employee[]>([]);
  const [orgBusinessUnits, setOrgBusinessUnits] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [editor, setEditor] = useState<TimeRequestApprovalGroup | null>(null);
  const [cardStep, setCardStep] = useState<{ group: TimeRequestApprovalGroup; step?: TimeRequestFlowStep } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  useEffect(() => {
    let active = true;
    void timeRequestApprovalStorage.load().then(data => { if (active) setGroups(data); })
      .catch(reason => { if (active) setError(reason.message); });
    void api.get<Employee[]>("/employees/approval-options").then(data => { if (active) setApprovalEmployees(data); })
      .catch(() => {});
    void api.get<NamedReference[]>("/reference/branches").then(rows => {
      if (active) setOrgBusinessUnits(rows.map(row => row.company_name || row.name));
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  const openEditor = (value: TimeRequestApprovalGroup | null) => {
    setError("");
    setEditor(value);
    onEditorChange(Boolean(value));
  };

  const mutate = async (operation: () => Promise<(current: TimeRequestApprovalGroup[]) => TimeRequestApprovalGroup[]>) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      const updateGroups = await operation();
      setGroups(current => updateGroups(current ?? []));
      setCardStep(null);
      openEditor(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : $ui("Could not save the approval flow."));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  const saveGroup = (group: TimeRequestApprovalGroup) => mutate(async () => {
    const saved = await timeRequestApprovalStorage.save(group);
    return current => [...current.filter(item => item.id !== saved.id), saved].sort((a, b) => a.sortOrder - b.sortOrder);
  });

  const staff = approvalEmployees.length ? approvalEmployees : employees;
  const businessUnits = unique([...orgBusinessUnits, ...staff.map(employee => employee.bu_full_name)])
    .filter(value => value.trim().toLowerCase() !== "all");
  const knownBusinessUnits = orgBusinessUnits.length ? businessUnits : [];
  if (editor) return <ApprovalGroupEditor group={editor} employees={staff} businessUnits={businessUnits} busy={busy} error={error} back={() => openEditor(null)} save={saveGroup} />;
  const visible = groups?.filter(group => [group.flowName, ...scopeFields.flatMap(([key]) => group[key]), ...group.steps.map(step => step.description)]
    .some(value => value.toLowerCase().includes(query.trim().toLowerCase())));
  const saveSteps = (group: TimeRequestApprovalGroup, steps: TimeRequestFlowStep[]) => saveGroup({ ...group, steps });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-80"><i className="ri-search-line pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input className="pl-8" type="search" aria-label={$ui("Search approval flows")} placeholder={$ui("Search BUs, sites, designations...")} value={query} onChange={event => setQuery(event.target.value)} />
        </div>
        <Button type="button" onClick={() => openEditor({ ...emptyGroup, sortOrder: Math.min(10000, Math.max(14, ...(groups ?? []).map(group => group.sortOrder)) + 1) })} disabled={!groups || busy}>
          <i className="ri-add-line" aria-hidden="true" />{$ui("Add Time Request Approval Flow")}
        </Button>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {!groups && !error && <p role="status" className="text-sm text-muted-foreground">{$ui("Loading approval flows...")}</p>}
      {visible?.length === 0 && <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">{$ui(query.trim() ? "No approval flows match your search." : "No approval flows configured yet.")}</p>}
      {visible?.map(group => (
        <article key={group.id} className="overflow-hidden rounded-xl border border-border bg-card">
          <header className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <i className="ri-flow-chart text-primary" aria-hidden="true" /><h2 className="text-sm font-bold uppercase">{group.flowName}</h2>
              {scopeFields.filter(([key]) => group[key].length > 0).map(([key, label, icon]) => (
                <span key={key} className={`rounded border px-2 py-0.5 text-[11px] ${key === "businessUnit" ? "border-primary/20 bg-primary/5 text-primary" : "border-border bg-muted text-muted-foreground"}`}>
                  <i className={`${icon} mr-1`} aria-hidden="true" />
                  {key === "businessUnit" && coversAllBusinessUnits(group.businessUnit, knownBusinessUnits)
                    ? `${$ui("BU:")} ${$ui("All")}`
                    : `${$ui(key === "businessUnit" ? "BU" : label)}: ${group[key].join(", ")}`}
                </span>
              ))}
            </div>
            <div className="flex gap-1">
              <Button variant="ghost" size="icon" aria-label={$ui("Edit approval flow")} disabled={busy} onClick={() => openEditor(group)}><i className="ri-edit-box-line" aria-hidden="true" /></Button>
              <Button variant="ghost" size="icon" aria-label={$ui("Delete approval flow")} disabled={busy} onClick={async () => {
                if (await confirmAction($ui("Delete this Time Request approval flow?"))) await mutate(async () => {
                  await timeRequestApprovalStorage.remove(group.id);
                  return current => current.filter(item => item.id !== group.id);
                });
              }}><i className="ri-delete-bin-line" aria-hidden="true" /></Button>
            </div>
          </header>
          <TimeRequestFlowSteps steps={group.steps} disabled={busy} onAdd={() => setCardStep({ group })} onEdit={step => setCardStep({ group, step })}
            onRemove={async step => {
              if (await confirmAction($ui("Delete this approval step?"))) await saveSteps(group, group.steps.filter(item => item.id !== step.id));
            }} />
          <ScopeSummary group={group} />
        </article>
      ))}
      {cardStep && <TimeRequestFlowStepDialog initialStep={cardStep.step} number={Math.max(0, ...cardStep.group.steps.map(step => step.step)) + 1} employees={staff} close={() => { if (!busy) setCardStep(null); }}
        save={step => {
          const { group } = cardStep;
          setCardStep(null);
          void saveSteps(group, cardStep.step ? group.steps.map(item => item.id === step.id ? step : item) : [...group.steps, step]);
        }} />}
    </div>
  );
}
