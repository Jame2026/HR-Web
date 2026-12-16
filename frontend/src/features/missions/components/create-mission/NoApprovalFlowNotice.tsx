import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";

interface NoApprovalFlowNoticeProps {
  /** False until an employee is chosen: there is nothing to look up yet. */
  hasEmployee: boolean;
}

/**
 * Shown where the approvers go when no Global Approval flow applies. Every mission needs one,
 * so the server will refuse to save until an administrator assigns a flow.
 */
export const NoApprovalFlowNotice: React.FC<NoApprovalFlowNoticeProps> = ({ hasEmployee }) => {
  const $ui = useAppUiText();
  if (!hasEmployee) {
    return <p className="text-xs text-muted-foreground">{$ui("Choose an employee to see who approves this mission.")}</p>;
  }
  return (
    <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
      <i className="ri-error-warning-line mt-0.5 text-base text-amber-600" aria-hidden="true" />
      <div className="space-y-0.5">
        <p className="font-semibold">{$ui("No approval flow is assigned for this employee's missions.")}</p>
        <p>{$ui("The mission can't be submitted until an administrator assigns one in Administration → Approval Flows.")}</p>
      </div>
    </div>
  );
};
