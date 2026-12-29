import { Ellipsis } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";
import { useUiText } from "@/hooks/useUiText";
import { approvalApi } from "./api";
import { numberApprovalSteps } from "./reviewerTitles";
import { removeReviewerFromStep } from "./approvalStepHelpers";
import { FlowExplanation, FlowStepsTable } from "./FlowStepsTable";
import type { RemoveAction, SaveAction } from "./settingsActions";
import type { ApprovalFlow, ApprovalSettings, NumberedApprovalStep } from "./types";

export type StepDialogTarget = { flow: ApprovalFlow; step?: NumberedApprovalStep; reviewerIndex?: number; triggerId: string };

type Props = {
  settings: ApprovalSettings;
  busy: boolean;
  flowNotFound: boolean;
  onEdit: (flow: ApprovalFlow) => void;
  openStepDialog: (target: StepDialogTarget) => void;
  mutate: SaveAction;
  remove: RemoveAction;
};

export function FlowsTab({ settings, busy, flowNotFound, onEdit, openStepDialog, mutate, remove }: Props) {
  const $ui = useUiText();

  async function deleteReviewer(flow: ApprovalFlow, step: NumberedApprovalStep, index: number) {
    const steps = removeReviewerFromStep(numberApprovalSteps(flow.steps), step.number, index);
    await remove(() => approvalApi.saveSteps(flow, steps), $ui("Delete this reviewer?"), $ui("Approval flow saved"));
  }

  return (
    <div className="min-w-0 space-y-5">
      {flowNotFound && <p role="alert" className="text-sm text-destructive">{$ui("Approval flow not found")}</p>}
      {settings.flows.map(row => (
        <section key={row.id} aria-labelledby={`flow-name-${row.id}`} className="min-w-0 rounded-[14px] border border-[#dfe3ec] bg-white">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#dfe3ec] p-5">
            <div className="min-w-0 flex-[1_1_20rem] [overflow-wrap:anywhere]">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id={`flow-name-${row.id}`} className="text-[19px] font-semibold">{row.name}</h2>
                <span className={`rounded-full px-3 py-1 text-sm font-medium ${row.is_active
                  ? "bg-[#e2f4ea] text-[#17653a]" : "bg-[#eceef3] text-[#4a5468]"}`}>
                  {$ui(row.is_active ? "Active" : "Inactive")}
                </span>
              </div>
              <p className="mt-2 text-[#566074]"><FlowExplanation steps={row.steps} /></p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={busy} onClick={() => onEdit(row)}
                className="min-h-11 rounded-[10px] border border-[#dfe3ec] px-4 font-semibold text-[#2b52d1] hover:bg-[#f7f8fb] disabled:opacity-50">
                {$ui("Edit flow")}
              </button>
              <DropdownMenu>
                <DropdownMenuTrigger disabled={busy} aria-label={`${$ui("More actions")}: ${row.name}`}
                  className="grid size-11 place-items-center rounded-[10px] border border-[#dfe3ec] hover:bg-[#f7f8fb] disabled:opacity-50">
                  <Ellipsis aria-hidden="true" size={20} />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem disabled={busy} className="min-h-11 text-[15px]" onSelect={() => void mutate(
                    () => approvalApi.saveFlow({ ...row, is_active: !row.is_active }),
                    $ui(row.is_active ? "Approval flow deactivated" : "Approval flow activated"),
                  )}>
                    {$ui(row.is_active ? "Deactivate" : "Activate")}
                  </DropdownMenuItem>
                  <DropdownMenuItem disabled={busy} className="min-h-11 text-[15px] text-red-700 focus:text-red-700" onSelect={() => void remove(
                    () => approvalApi.deleteFlow(row.id!), $ui("Delete this approval flow?"), $ui("Approval flow deleted"),
                  )}>
                    {$ui("Delete")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
          <FlowStepsTable flow={row} settings={settings} busy={busy}
            onAddStep={triggerId => openStepDialog({ flow: row, triggerId })}
            onEditReviewer={(step, reviewerIndex, triggerId) => openStepDialog({ flow: row, step, reviewerIndex, triggerId })}
            onDeleteReviewer={(step, reviewerIndex) => void deleteReviewer(row, step, reviewerIndex)} />
        </section>
      ))}
      {!settings.flows.length && <p role="status" className="rounded-[14px] border border-[#dfe3ec] bg-white p-5 text-center text-[#566074]">{$ui("No approval flows configured")}</p>}
    </div>
  );
}
