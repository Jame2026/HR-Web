import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { getLeaveEmployeeName } from "../../../utils/leaveDisplayUtils";
import { formatEmployeePosition } from "@/shared/lib/employeeName";

interface StepFormFieldsProps {
  approvalCondition: "AND" | "OR" | "CC";
  setApprovalCondition: (val: "AND" | "OR" | "CC") => void;
  flowTitle: string;
  setFlowTitle: (val: string) => void;
  flowType: string;
  setFlowType: (val: string) => void;
  description: string;
  setDescription: (val: string) => void;
  employeeId: string;
  setEmployeeId: (val: string) => void;
  conditionValue: string;
  setConditionValue: (val: string) => void;
  stepNumber: number;
  setStepNumber: (val: number) => void;
  expiredHours: string;
  setExpiredHours: (val: string) => void;
  displayInPrint: boolean;
  setDisplayInPrint: (val: boolean) => void;
  dynamicEmployees: any[];
}

export function LeaveApprovalFlowStepFormFields({
  approvalCondition,
  setApprovalCondition,
  flowTitle,
  setFlowTitle,
  flowType,
  setFlowType,
  description,
  setDescription,
  employeeId,
  setEmployeeId,
  conditionValue,
  setConditionValue,
  stepNumber,
  setStepNumber,
  expiredHours,
  setExpiredHours,
  displayInPrint,
  setDisplayInPrint,
  dynamicEmployees,
}: StepFormFieldsProps) {
  const $ui = useAppUiText();
  const handleFlowTypeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setFlowType(val);
    setEmployeeId("");
    if (val === "Line Supervisor") {
      setDescription("Line Supervisor");
    } else if (val === "Head of Department") {
      setDescription("Head of Department");
    } else if (val === "HR Division and Department" || val === "HR Department") {
      setDescription("HR Division and Department");
      setApprovalCondition("CC");
    } else if (val === "Employee" && description === "Line Supervisor") {
      setDescription("");
    }
  };

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] items-center gap-2">
        <label className="text-foreground font-normal sm:text-right pr-2">{$ui("Approval condition")}<span className="text-rose-500">*</span>
        </label>
        <select
          value={approvalCondition}
          onChange={(e) => setApprovalCondition(e.target.value as "AND" | "OR" | "CC")}
          className="w-full px-3 py-1.5 border border-input rounded bg-white text-foreground text-xs focus:outline-none focus:border-primary cursor-pointer"
        >
          <option value="AND">{$ui("AND")}</option>
          <option value="OR">{$ui("OR")}</option>
          <option value="CC">{$ui("CC")}</option>
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] items-center gap-2">
        <label className="text-foreground font-normal sm:text-right pr-2">{$ui("Flow title")}</label>
        <input
          type="text"
          placeholder={$ui("Flow title")}
          value={flowTitle}
          onChange={(e) => setFlowTitle(e.target.value)}
          className="w-full px-3 py-1.5 border border-input rounded bg-white text-foreground text-xs focus:outline-none focus:border-primary"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] items-center gap-2">
        <label className="text-foreground font-normal sm:text-right pr-2">{$ui("Flow Type")}<span className="text-rose-500">*</span>
        </label>
        <select
          value={flowType}
          onChange={handleFlowTypeChange}
          className="w-full px-3 py-1.5 border border-input rounded bg-white text-foreground text-xs focus:outline-none focus:border-primary cursor-pointer"
        >
          <option value="Line Supervisor">{$ui("Line Supervisor (from Employee Info)")}</option>
          <option value="Head of Department">{$ui("Head of Department (from Employee Info)")}</option>
          <option value="HR Division and Department">{$ui("HR Division and Department (CC)")}</option>
          <option value="Employee">{$ui("Employee (Specific)")}</option>
          <option value="Role">{$ui("Role")}</option>
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] items-center gap-2">
        {flowType === "Employee" ? (
          <select
            aria-label={$ui("Approver employee")}
            required
            value={employeeId}
            onChange={(e) => {
              const selected = dynamicEmployees.find((employee) => employee.id === e.target.value);
              setEmployeeId(e.target.value);
              setDescription(selected ? getLeaveEmployeeName(selected) : "");
            }}
            className="min-h-11 w-full cursor-pointer rounded border border-border bg-background px-3 text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">{$ui("Select an employee")}</option>
            {dynamicEmployees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {getLeaveEmployeeName(employee)}{formatEmployeePosition(employee.position || employee.role, (employee as any).employee_level) ? $ui("({{value0}})", { value0: formatEmployeePosition(employee.position || employee.role, (employee as any).employee_level) }) : ""}
              </option>
            ))}
          </select>
        ) : flowType.includes("HR") && dynamicEmployees.length > 0 ? (
          <div className="space-y-1">
            <input
              type="text"
              list="employee-step-modal-datalist"
              placeholder={flowType.includes("HR") ? $ui("HR Division & Department (or select specific reviewer)") : $ui("Select or enter employee name")}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-1.5 border border-input rounded bg-white text-foreground text-xs focus:outline-none focus:border-primary"
            />
            <datalist id="employee-step-modal-datalist">
              {flowType.includes("HR") && <option value="HR Division and Department">{$ui("HR Division and Department (Auto by Settings)")}</option>}
              {dynamicEmployees.map((emp) => {
                const name = getLeaveEmployeeName(emp);
                return <option key={emp.id} value={name}>{formatEmployeePosition(emp.position || emp.role, (emp as any).employee_level) ? $ui("{{value0}} ({{value1}})", { value0: (name), value1: formatEmployeePosition(emp.position || emp.role, (emp as any).employee_level) }) : name}</option>;
              })}
            </datalist>
          </div>
        ) : (
          <input
            type="text"
            placeholder={flowType}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-1.5 border border-input rounded bg-white text-foreground text-xs focus:outline-none focus:border-primary"
          />
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] items-center gap-2">
        <label className="text-foreground font-normal sm:text-right pr-2">{$ui("Condition")}<span className="text-rose-500">*</span>
        </label>
        <div className="flex items-center border border-input rounded overflow-hidden">
          <span className="bg-muted text-foreground px-3 py-1.5 border-r border-input text-xs font-normal whitespace-nowrap select-none">{$ui("Leave >=")}</span>
          <input
            type="number"
            value={conditionValue}
            onChange={(e) => setConditionValue(e.target.value)}
            className="flex-1 px-3 py-1.5 bg-white text-foreground text-xs focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] items-center gap-2">
        <label className="text-foreground font-normal sm:text-right pr-2">{$ui("Step")}<span className="text-rose-500">*</span>
        </label>
        <input
          type="number"
          min={1}
          value={stepNumber}
          onChange={(e) => setStepNumber(Number(e.target.value))}
          className="w-full px-3 py-1.5 border border-input rounded bg-white text-foreground text-xs focus:outline-none focus:border-primary"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] items-center gap-2">
        <label className="text-foreground font-normal sm:text-right pr-2">{$ui("Expired hours")}</label>
        <input
          type="text"
          value={expiredHours}
          onChange={(e) => setExpiredHours(e.target.value)}
          className="w-full px-3 py-1.5 border border-input rounded bg-white text-foreground text-xs focus:outline-none focus:border-primary"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] items-center gap-2">
        <div />
        <label className="inline-flex items-center gap-2 cursor-pointer text-foreground select-none">
          <input
            type="checkbox"
            checked={displayInPrint}
            onChange={(e) => setDisplayInPrint(e.target.checked)}
            className="rounded border-input text-primary focus:ring-primary cursor-pointer"
          />
          <span>{$ui("Display in print")}</span>
        </label>
      </div>
    </>
  );
}
