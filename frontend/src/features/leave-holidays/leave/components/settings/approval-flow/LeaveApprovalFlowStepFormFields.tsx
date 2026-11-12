import React from "react";
import { getLeaveEmployeeName } from "../../../utils/leaveDisplayUtils";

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
        <label className="text-slate-700 dark:text-slate-300 font-normal sm:text-right pr-2">
          Approval condition <span className="text-rose-500">*</span>
        </label>
        <select
          value={approvalCondition}
          onChange={(e) => setApprovalCondition(e.target.value as "AND" | "OR" | "CC")}
          className="w-full px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-[#29ABE2] cursor-pointer"
        >
          <option value="AND">AND</option>
          <option value="OR">OR</option>
          <option value="CC">CC</option>
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] items-center gap-2">
        <label className="text-slate-700 dark:text-slate-300 font-normal sm:text-right pr-2">Flow title</label>
        <input
          type="text"
          placeholder="Flow title"
          value={flowTitle}
          onChange={(e) => setFlowTitle(e.target.value)}
          className="w-full px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-[#29ABE2]"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] items-center gap-2">
        <label className="text-slate-700 dark:text-slate-300 font-normal sm:text-right pr-2">
          Flow Type <span className="text-rose-500">*</span>
        </label>
        <select
          value={flowType}
          onChange={handleFlowTypeChange}
          className="w-full px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-[#29ABE2] cursor-pointer"
        >
          <option value="Line Supervisor">Line Supervisor (from Employee Info)</option>
          <option value="Head of Department">Head of Department (from Employee Info)</option>
          <option value="HR Division and Department">HR Division and Department (CC)</option>
          <option value="Employee">Employee (Specific)</option>
          <option value="Role">Role</option>
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] items-center gap-2">
        {flowType === "Employee" ? (
          <select
            aria-label="Approver employee"
            required
            value={employeeId}
            onChange={(e) => {
              const selected = dynamicEmployees.find((employee) => employee.id === e.target.value);
              setEmployeeId(e.target.value);
              setDescription(selected ? getLeaveEmployeeName(selected) : "");
            }}
            className="min-h-11 w-full cursor-pointer rounded border border-border bg-background px-3 text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">Select an employee</option>
            {dynamicEmployees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {getLeaveEmployeeName(employee)}{employee.position || employee.role ? ` (${employee.position || employee.role})` : ""}
              </option>
            ))}
          </select>
        ) : flowType.includes("HR") && dynamicEmployees.length > 0 ? (
          <div className="space-y-1">
            <input
              type="text"
              list="employee-step-modal-datalist"
              placeholder={flowType.includes("HR") ? "HR Division & Department (or select specific reviewer)" : "Select or enter employee name"}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-[#29ABE2]"
            />
            <datalist id="employee-step-modal-datalist">
              {flowType.includes("HR") && <option value="HR Division and Department">HR Division and Department (Auto by Settings)</option>}
              {dynamicEmployees.map((emp) => {
                const name = getLeaveEmployeeName(emp);
                return <option key={emp.id} value={name}>{emp.position || emp.role ? `${name} (${emp.position || emp.role})` : name}</option>;
              })}
            </datalist>
          </div>
        ) : (
          <input
            type="text"
            placeholder={flowType}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-[#29ABE2]"
          />
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] items-center gap-2">
        <label className="text-slate-700 dark:text-slate-300 font-normal sm:text-right pr-2">
          Condition <span className="text-rose-500">*</span>
        </label>
        <div className="flex items-center border border-slate-300 dark:border-slate-700 rounded overflow-hidden">
          <span className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-3 py-1.5 border-r border-slate-300 dark:border-slate-700 text-xs font-normal whitespace-nowrap select-none">
            Leave &gt;=
          </span>
          <input
            type="number"
            value={conditionValue}
            onChange={(e) => setConditionValue(e.target.value)}
            className="flex-1 px-3 py-1.5 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] items-center gap-2">
        <label className="text-slate-700 dark:text-slate-300 font-normal sm:text-right pr-2">
          Step <span className="text-rose-500">*</span>
        </label>
        <input
          type="number"
          min={1}
          value={stepNumber}
          onChange={(e) => setStepNumber(Number(e.target.value))}
          className="w-full px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-[#29ABE2]"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] items-center gap-2">
        <label className="text-slate-700 dark:text-slate-300 font-normal sm:text-right pr-2">Expired hours</label>
        <input
          type="text"
          value={expiredHours}
          onChange={(e) => setExpiredHours(e.target.value)}
          className="w-full px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-[#29ABE2]"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] items-center gap-2">
        <div />
        <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300 select-none">
          <input
            type="checkbox"
            checked={displayInPrint}
            onChange={(e) => setDisplayInPrint(e.target.checked)}
            className="rounded border-slate-300 text-[#29ABE2] focus:ring-[#29ABE2] cursor-pointer"
          />
          <span>Display in print</span>
        </label>
      </div>
    </>
  );
}
