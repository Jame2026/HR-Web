import { useRef } from "react";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { ApprovalPreview } from "@/features/system-admin-audit/approval-flows/ApprovalPreview";
import { LeaveFormSection } from "./LeaveFormSection";

interface LeaveFlowApproversSectionProps {
  employeeId: string;
  leaveDays: number;
  calculatingDays?: boolean;
}

export function LeaveFlowApproversSection({ employeeId, leaveDays, calculatingDays = false }: LeaveFlowApproversSectionProps) {
  const $ui = useAppUiText();
  const settledDays = useRef<number | undefined>(undefined);
  if (!calculatingDays) settledDays.current = Number.isFinite(leaveDays) && leaveDays > 0 ? leaveDays : undefined;
  const days = settledDays.current;

  if (!employeeId) {
    return (
      <LeaveFormSection title="APPROVERS INFO">
        <p className="py-2 text-xs text-muted-foreground">{$ui("Select an employee to see who will approve this request.")}</p>
      </LeaveFormSection>
    );
  }

  return (
    <ApprovalPreview module="leave" employeeId={employeeId} leaveDays={days} allowRetry>
      <LeaveFormSection title="APPROVERS INFO">
        <p role="alert" className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300">
          {$ui("No approval flow is assigned for this employee's leave. Ask an administrator to assign one in Approval Flows.")}
        </p>
      </LeaveFormSection>
    </ApprovalPreview>
  );
}
