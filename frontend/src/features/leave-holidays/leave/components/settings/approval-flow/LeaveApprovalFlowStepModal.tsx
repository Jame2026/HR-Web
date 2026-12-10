import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, useEffect } from "react";
import { api } from "@/shared/lib/apiClient";
import type { LeaveApprovalFlowStep } from "../../../services/leaveApprovalGroupService";
import { LeaveApprovalFlowStepFormFields } from "./LeaveApprovalFlowStepFormFields";

interface LeaveApprovalFlowStepModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (step: LeaveApprovalFlowStep) => void;
  initialStep?: LeaveApprovalFlowStep | null;
  stepIndex?: number;
  employees?: Array<{ id: string; first_name?: string; last_name?: string; role?: string; department?: string; position?: string; full_name?: string }>;
}

export const LeaveApprovalFlowStepModal: React.FC<LeaveApprovalFlowStepModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialStep,
  stepIndex = 1,
  employees = [],
}) => {
  const $ui = useAppUiText();
  const [approvalCondition, setApprovalCondition] = useState<"AND" | "OR" | "CC">("AND");
  const [flowTitle, setFlowTitle] = useState("Notified to");
  const [flowType, setFlowType] = useState<string>("Line Supervisor");
  const [description, setDescription] = useState("Line Supervisor");
  const [employeeId, setEmployeeId] = useState("");
  const [conditionPrefix, setConditionPrefix] = useState(">=");
  const [conditionValue, setConditionValue] = useState("0");
  const [stepNumber, setStepNumber] = useState(1);
  const [expiredHours, setExpiredHours] = useState("");
  const [displayInPrint, setDisplayInPrint] = useState(true);
  const [dynamicEmployees, setDynamicEmployees] = useState(employees);

  useEffect(() => {
    if (employees && employees.length > 0) {
      setDynamicEmployees(employees);
    } else {
      api.get<typeof employees>("/employees/approval-options")
        .then((data) => setDynamicEmployees(data))
        .catch(() => setDynamicEmployees([]));
    }
  }, [employees]);

  useEffect(() => {
    if (initialStep) {
      setEmployeeId(initialStep.employeeId || "");
      const cond = (initialStep.approvalCondition as any) || (initialStep.conditionPrefix === "CC" ? "CC" : initialStep.conditionPrefix === "AND" ? "AND" : "OR");
      setApprovalCondition(cond);
      setFlowTitle(initialStep.flowTitle || "Notified to");
      setFlowType(initialStep.flowType || "Line Supervisor");
      setDescription(initialStep.description || "Line Supervisor");

      const match = initialStep.condition?.match(/^(.*?)\s*([-\d.]+)?$/);
      if (match) {
        setConditionPrefix(match[1]?.trim() || ">=");
        setConditionValue(match[2] || "0");
      } else {
        setConditionPrefix(">=");
        setConditionValue(initialStep.condition || "0");
      }

      setStepNumber(initialStep.step || 1);
      setExpiredHours(initialStep.expiredHours ? String(initialStep.expiredHours) : "");
      setDisplayInPrint(initialStep.displayInPrint !== false);
    } else {
      setEmployeeId("");
      setApprovalCondition(stepIndex === 1 ? "AND" : stepIndex === 3 ? "CC" : "OR");
      setFlowTitle("Notified to");
      setFlowType(stepIndex === 1 ? "Line Supervisor" : stepIndex === 2 ? "Head of Department" : "HR Division and Department");
      setDescription(stepIndex === 1 ? "Line Supervisor" : stepIndex === 2 ? "Head of Department" : "HR Division and Department");
      setConditionPrefix(">=");
      setConditionValue("0");
      setStepNumber(stepIndex);
      setExpiredHours("");
      setDisplayInPrint(true);
    }
  }, [initialStep, stepIndex, isOpen]);

  if (!isOpen) return null;

  const handleDone = (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const finalCondition = `${conditionPrefix}${conditionValue}`;
    const matchedEmp = dynamicEmployees.find(
      (em) => em.id === employeeId
    );
    const newStep: LeaveApprovalFlowStep = {
      id: initialStep?.id || `step-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      conditionPrefix: stepNumber > 1 ? approvalCondition : "",
      approvalCondition,
      flowTitle: flowTitle.trim() || "Notified to",
      flowType: flowType || "Line Supervisor",
      description: description.trim() || "Line Supervisor",
      employeeId: flowType === "Employee" ? employeeId : undefined,
      condition: finalCondition,
      step: Number(stepNumber) || 1,
      expiredHours: expiredHours.trim() ? expiredHours.trim() : undefined,
      displayInPrint,
      avatarUrl: (matchedEmp as any)?.avatar_url || initialStep?.avatarUrl || null,
      position: matchedEmp?.position || matchedEmp?.role || initialStep?.position || null,
    };
    onSave(newStep);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in-50">
      <div className="bg-white border border-border rounded-lg shadow-2xl w-full max-w-lg overflow-hidden text-xs">
        <div className="px-6 py-4 border-b border-border">
          <h2 className="text-sm font-bold text-primary tracking-wide uppercase">{$ui("APPROVAL FLOW")}</h2>
        </div>

        <form onSubmit={handleDone} className="p-6 space-y-3.5">
          <LeaveApprovalFlowStepFormFields
            approvalCondition={approvalCondition}
            setApprovalCondition={setApprovalCondition}
            flowTitle={flowTitle}
            setFlowTitle={setFlowTitle}
            flowType={flowType}
            setFlowType={setFlowType}
            description={description}
            setDescription={setDescription}
            employeeId={employeeId}
            setEmployeeId={setEmployeeId}
            conditionValue={conditionValue}
            setConditionValue={setConditionValue}
            stepNumber={stepNumber}
            setStepNumber={setStepNumber}
            expiredHours={expiredHours}
            setExpiredHours={setExpiredHours}
            displayInPrint={displayInPrint}
            setDisplayInPrint={setDisplayInPrint}
            dynamicEmployees={dynamicEmployees}
          />

          <div className="pt-4 border-t border-border flex items-center justify-end gap-2">
            <button
              type="submit"
              className="px-4 py-1.5 bg-primary hover:bg-sky-600 text-primary-foreground font-medium rounded flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
            >
              <i className="ri-checkbox-circle-line text-sm" />
              <span>{$ui("Done")}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 bg-white hover:bg-accent border border-input text-foreground font-medium rounded flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
            >
              <i className="ri-close-line text-sm" />
              <span>{$ui("Cancel")}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
