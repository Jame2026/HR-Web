import { useState, type SubmitEvent } from "react";
import { useUiText } from "@/hooks/useUiText";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import * as Dialog from "@radix-ui/react-dialog";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";
import type { Employee } from "../../types";
import type { TimeRequestFlowStep } from "../../services/timeRequestApprovalService";

const flowTypes: TimeRequestFlowStep["flowType"][] = ["Line Supervisor", "Head of Department", "HR Division and Department", "Employee", "Role"];
const columns = ["No.", "Approval condition", "Flow title", "Flow Type", "Description", "Condition", "Step", "Expired hours", "Display in print"];
const selectClass = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm";

export function TimeRequestFlowSteps({ steps, onAdd, onEdit, onRemove, disabled }: {
  steps: TimeRequestFlowStep[];
  onAdd: () => void;
  onEdit: (step: TimeRequestFlowStep) => void;
  onRemove: (step: TimeRequestFlowStep) => void;
  disabled: boolean;
}) {
  const $ui = useUiText();
  return (
    <div className="overflow-x-auto">
      <table className="w-full whitespace-nowrap text-left text-xs">
        <thead className="border-y border-border bg-muted">
          <tr>
            {columns.map(label => <th key={label} scope="col" className="px-4 py-3 font-semibold">{$ui(label)}</th>)}
            <th scope="col" className="px-3 py-2 text-right">
              <Button type="button" variant="ghost" size="icon" aria-label={$ui("Add flow step")} onClick={onAdd} disabled={disabled}>
                <i className="ri-add-circle-line text-primary" aria-hidden="true" />
              </Button>
            </th>
          </tr>
        </thead>
        <tbody>
          {steps.map((step, index) => (
            <tr key={step.id} className="border-b border-border">
              <td className="px-4 py-3 text-muted-foreground">{index + 1}</td>
              <td className="px-4 py-3 font-semibold">{(index > 0 || step.approvalCondition === "CC") && step.approvalCondition}</td>
              <td className="px-4 py-3">{step.flowTitle}</td>
              <td className="px-4 py-3">{$ui(step.flowType)}</td>
              <td className="px-4 py-3"><span className="rounded border border-border bg-muted px-2 py-0.5">{step.description}</span></td>
              <td className="px-4 py-3">{step.condition}</td>
              <td className="px-4 py-3">{step.step}</td>
              <td className="px-4 py-3">{step.expiredHours}</td>
              <td className="px-4 py-3 text-center">{step.displayInPrint && <i className="ri-check-line" aria-label={$ui("Display in print")} />}</td>
              <td className="px-3 py-2 text-right">
                <Button type="button" variant="ghost" size="icon" aria-label={$ui("Edit flow step")} onClick={() => onEdit(step)} disabled={disabled}><i className="ri-pencil-line" aria-hidden="true" /></Button>
                <Button type="button" variant="ghost" size="icon" aria-label={$ui("Delete flow step")} onClick={() => onRemove(step)} disabled={disabled}><i className="ri-delete-bin-line" aria-hidden="true" /></Button>
              </td>
            </tr>
          ))}
          {!steps.length && <tr><td colSpan={10} className="px-4 py-7 text-center italic text-muted-foreground">{$ui("No records found")}</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

export function TimeRequestFlowStepDialog({ initialStep, number, employees, save, close }: {
  initialStep?: TimeRequestFlowStep;
  number: number;
  employees: Employee[];
  save: (value: TimeRequestFlowStep) => void;
  close: () => void;
}) {
  const $ui = useUiText();
  const [step, setStep] = useState<TimeRequestFlowStep>(() => initialStep ?? {
    id: crypto.randomUUID(), flowType: "Line Supervisor", flowTitle: "Approved by", description: "Line Supervisor",
    approvalCondition: "AND", condition: ">=0", step: number, displayInPrint: true,
  });
  const selected = employees.find(employee => employee.id === step.employeeId);
  const name = (employee: Employee) => employee.display_name || `${employee.first_name ?? ""} ${employee.last_name ?? ""}`.trim();
  const fixedDescription = step.flowType !== "Role" && step.flowType !== "Employee";
  const set = <K extends keyof TimeRequestFlowStep>(key: K, value: TimeRequestFlowStep[K]) => setStep(current => ({ ...current, [key]: value }));
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const approvalCondition = step.flowType === "HR Division and Department" ? "CC" : step.approvalCondition;
    save({
      ...step, approvalCondition, conditionPrefix: approvalCondition,
      description: selected && step.flowType === "Employee" ? name(selected) : fixedDescription ? step.flowType : step.description.trim(),
      employeeId: step.flowType === "Employee" ? step.employeeId : undefined,
    });
  };

  return (
    <Dialog.Root open onOpenChange={open => { if (!open) close(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-black/40" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[71] max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 space-y-4 overflow-y-auto rounded-lg border border-border bg-card p-6 shadow-xl">
          <Dialog.Title className="font-semibold text-primary">{$ui("Approval Flow")}</Dialog.Title>
          <Dialog.Description className="sr-only">{$ui("Configure a Time Request approval step")}</Dialog.Description>
          <form onSubmit={submit} className="space-y-3">
            <FieldRow label={$ui("Approval condition")} required>
              <select aria-label={$ui("Approval condition")} value={step.approvalCondition} className={selectClass} disabled={step.flowType === "HR Division and Department"} onChange={event => set("approvalCondition", event.target.value as TimeRequestFlowStep["approvalCondition"])}>
                <option>AND</option><option>OR</option><option>CC</option>
              </select>
            </FieldRow>
            <FieldRow label={$ui("Flow title")} required><Input aria-label={$ui("Flow title")} required maxLength={256} value={step.flowTitle} onChange={event => set("flowTitle", event.target.value)} /></FieldRow>
            <FieldRow label={$ui("Flow Type")} required>
              <select aria-label={$ui("Flow Type")} className={selectClass} value={step.flowType} onChange={event => {
                const flowType = event.target.value as TimeRequestFlowStep["flowType"];
                setStep(current => ({ ...current, flowType, employeeId: undefined, description: flowType === "Role" ? "" : flowType,
                  approvalCondition: flowType === "HR Division and Department" ? "CC" : current.approvalCondition }));
              }}>
                {flowTypes.map(type => <option key={type} value={type}>{$ui(type === "Employee" ? "Employee (Specific)" : type)}</option>)}
              </select>
            </FieldRow>
            <FieldRow label={$ui(step.flowType === "Employee" ? "Employee" : "Description")} required>
              {step.flowType === "Employee" ? (
                <select aria-label={$ui("Employee")} className={selectClass} required value={step.employeeId ?? ""} onChange={event => set("employeeId", event.target.value)}>
                  <option value="">{$ui("Select an employee")}</option>
                  {employees.map(employee => <option key={employee.id} value={employee.id}>{name(employee)}{employee.employee_code ? ` · ${employee.employee_code}` : ""}</option>)}
                </select>
              ) : <Input aria-label={$ui("Description")} required maxLength={256} readOnly={fixedDescription} value={fixedDescription ? step.flowType : step.description} onChange={event => set("description", event.target.value)} />}
            </FieldRow>
            <FieldRow label={$ui("Condition")} required>
              <div className="flex items-center gap-2"><span className="shrink-0">{$ui("Attendance days >=")}</span><Input aria-label={$ui("Attendance days")} type="number" step="any" min={0} required value={step.condition.slice(2).trim()} onChange={event => set("condition", `>=${event.target.value}`)} /></div>
            </FieldRow>
            <FieldRow label={$ui("Step")} required><Input aria-label={$ui("Step")} type="number" min={1} required value={step.step} onChange={event => set("step", Number(event.target.value))} /></FieldRow>
            <FieldRow label={$ui("Expired hours")}><Input aria-label={$ui("Expired hours")} type="number" min={0} value={step.expiredHours ?? ""} onChange={event => set("expiredHours", event.target.value)} /></FieldRow>
            <label className="flex items-center justify-end gap-2"><input type="checkbox" checked={step.displayInPrint} onChange={event => set("displayInPrint", event.target.checked)} />{$ui("Display in print")}</label>
            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button type="submit">{$ui("Done")}</Button>
              <Button type="button" variant="outline" onClick={close}>{$ui("Cancel")}</Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
