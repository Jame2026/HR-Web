import { Link } from "react-router-dom";
import { useUiText as useAppUiText } from "@/hooks/useUiText";

export function LeaveApprovalFlowMovedNotice() {
  const $ui = useAppUiText();
  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
      <div className="flex items-start gap-3">
        <i aria-hidden="true" className="ri-git-branch-line mt-0.5 text-lg text-primary" />
        <div className="space-y-2">
          <h2 className="text-sm font-bold text-foreground">{$ui("Leave approvals now use Administrator Approval Flows")}</h2>
          <p className="text-xs text-muted-foreground">
            {$ui("New leave requests follow the flow assigned to the Leave Request module in Administrator → Approval Flows. Requests submitted before this change finish on the approval steps they started with.")}
          </p>
          <Link
            to="/admin/approval-flows"
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
          >
            <i aria-hidden="true" className="ri-external-link-line" />
            {$ui("Open Approval Flows")}
          </Link>
        </div>
      </div>
    </div>
  );
}
