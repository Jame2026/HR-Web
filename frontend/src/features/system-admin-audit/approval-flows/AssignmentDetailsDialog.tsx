import { useUiText } from "@/hooks/useUiText";
import { Dialog, DialogContent, DialogTitle } from "@/shared/components/ui/dialog";
import { assignmentScopeLabels } from "./labels";
import { approvalModuleName } from "./settingsNames";
import type { ApprovalAssignment, ApprovalSettings, AssignmentScope } from "./types";

type Props = { assignment: ApprovalAssignment; settings: ApprovalSettings; onClose: () => void };

/** Read-only View dialog for one assignment; gives focus back to its Actions button when closed. */
export function AssignmentDetailsDialog({ assignment, settings, onClose }: Props) {
  const $ui = useUiText();
  const flow = settings.flows.find(item => item.id === assignment.flow_id);
  const details: [string, string | number][] = [
    ["Module", approvalModuleName(settings, assignment.module, $ui)],
    ["Approval Flow", flow?.name || "—"],
    ["Order", assignment.priority],
    ["Status", $ui(assignment.is_active && flow?.is_active ? "Active" : "Inactive")],
    ...(Object.keys(assignmentScopeLabels) as AssignmentScope[]).map((key): [string, string] =>
      [assignmentScopeLabels[key], (assignment[key] ?? []).join(", ") || $ui("All")]),
  ];

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent
        className="w-[calc(100%-2rem)] max-w-xl rounded-xl"
        aria-describedby={undefined}
        onCloseAutoFocus={event => {
          event.preventDefault();
          document.getElementById(`assignment-actions-${assignment.id}`)?.focus();
        }}
      >
        <DialogTitle className="pr-8">{$ui("View Approval Assignment")}</DialogTitle>
        <dl className="grid grid-cols-[minmax(6rem,auto)_minmax(0,1fr)] gap-x-4 gap-y-3 text-sm">
          {details.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{$ui(label)}</dt>
              <dd className="break-words">{value}</dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  );
}
