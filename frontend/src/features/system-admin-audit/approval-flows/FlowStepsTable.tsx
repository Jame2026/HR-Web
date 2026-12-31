import { useUiText } from "@/hooks/useUiText";
import { defaultReviewerTitle } from "./reviewerTitles";
import { flowDisplayRows } from "./flowDisplayRows";
import { approvalReviewerName } from "./settingsNames";
import type { ApprovalFlow, ApprovalSettings, NumberedApprovalStep } from "./types";

type Props = {
  flow: ApprovalFlow;
  settings: ApprovalSettings;
  busy: boolean;
  onAddStep: (triggerId: string) => void;
  onEditReviewer: (step: NumberedApprovalStep, reviewerIndex: number, triggerId: string) => void;
  onDeleteReviewer: (step: NumberedApprovalStep, reviewerIndex: number) => void;
};

export function FlowExplanation({ steps }: Readonly<{ steps: ApprovalFlow["steps"] }>) {
  const $ui = useUiText();
  const approvers = flowDisplayRows(steps).filter(row => row.rule !== "CC");
  if (!approvers.length) return $ui("No approvers yet.");
  if (approvers.some(({ reviewer }) => (reviewer.minimumLeaveDays ?? 0) > 0)) {
    return $ui("For leave requests, only approvers whose conditions are met are asked.");
  }
  if (approvers.length === 1) return $ui("One approval is needed.");

  const connections = approvers.slice(1);
  if (connections.every(row => row.rule === "AND")) return $ui("Everyone must approve, one after the other.");
  if (connections.every(row => row.rule === "OR")) {
    const value0 = approvers[0].step.number;
    return approvers.length === 2
      ? $ui("Either approver can decide; both are asked at step {{value0}}.", { value0 })
      : $ui("Any one approver can decide; all are asked at step {{value0}}.", { value0 });
  }
  return $ui("Follows the AND / OR rules below.");
}

const ruleColors = {
  AND: "bg-[#e4eafc] text-[#2443ad]",
  OR: "bg-[#fdebd3] text-[#864a05]",
  CC: "bg-[#eceef3] text-[#4a5468]",
};
const actionClass = "size-[44px] rounded-[10px] text-lg hover:bg-[#eceef3] disabled:opacity-50";

export function FlowStepsTable({ flow, settings, busy, onAddStep, onEditReviewer, onDeleteReviewer }: Readonly<Props>) {
  const $ui = useUiText();
  const addStepId = `add-flow-step-${flow.id}`;
  const rows = flowDisplayRows(flow.steps);
  const approverCount = rows.filter(row => row.rule !== "CC").length;

  return (
    <>
      <div role="region" aria-labelledby={`flow-name-${flow.id}`} tabIndex={0}
        className="overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#2b52d1] print:overflow-visible">
        <table className="w-full min-w-[820px] text-left text-[15px] text-[#1a2233] print:min-w-0" aria-labelledby={`flow-name-${flow.id}`}>
          <thead className="bg-[#f7f8fb] text-[13px] text-[#566074] [&_th]:p-3 [&_th]:font-semibold">
            <tr>
              <th scope="col">{$ui("Step")}</th>
              <th scope="col">{$ui("Person or role")}</th>
              <th scope="col">{$ui("Title on form")}</th>
              <th scope="col">{$ui("Rule")}</th>
              <th scope="col">{$ui("Approval condition")}</th>
              <th scope="col">{$ui("Condition")}</th>
              <th scope="col">{$ui("In print")}</th>
              <th scope="col" className="text-right print:hidden">{$ui("Actions")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ step, reviewer, reviewerIndex, rule, key }) => {
              const name = approvalReviewerName(settings, reviewer, $ui);
              const isCc = rule === "CC";
              const canDelete = isCc || approverCount > 1;
              const editId = `edit-reviewer-${flow.id}-${key}`;
              return (
                <tr key={key} className={`border-t border-[#e8ebf1] ${reviewer.displayInPrint === false ? "print:hidden" : ""}`}>
                  <td className="p-3">
                    <span className={`inline-flex size-[28px] items-center justify-center rounded-full font-semibold ${isCc
                      ? "border border-dashed border-[#566074] text-[#566074]" : "bg-[#2b52d1] text-white print:border print:bg-white print:text-black"}`}>
                      {step.number}
                    </span>
                  </td>
                  <td className="break-words p-3 font-semibold">{name}</td>
                  <td className="break-words p-3">{$ui(reviewer.title || defaultReviewerTitle(step.mode))}</td>
                  <td className="p-3">
                    {rule ? (
                      <span className={`inline-block whitespace-nowrap rounded-full px-2 py-1 text-[13px] font-semibold ${ruleColors[rule]}`}>
                        {isCc ? $ui("CC, notify only") : rule}
                      </span>
                    ) : <span className="text-[#566074]">{$ui("Starts the flow")}</span>}
                  </td>
                  <td className="p-3">{step.mode}</td>
                  <td className="whitespace-nowrap p-3 tabular-nums">&gt;= {reviewer.minimumLeaveDays ?? 0}</td>
                  <td className="p-3">{reviewer.displayInPrint === false ? $ui("No") : $ui("Yes")}</td>
                  <td className="px-3 print:hidden">
                    <div className="flex justify-end gap-1">
                      <button type="button" id={editId} className={`${actionClass} text-[#2b52d1]`}
                        disabled={busy} aria-label={$ui("Edit {{value0}}", { value0: name })} title={$ui("Edit reviewer")}
                        onClick={() => onEditReviewer(step, reviewerIndex, editId)}>
                        <i className="ri-pencil-line" aria-hidden="true" />
                      </button>
                      <button type="button" className={`${actionClass} text-[#566074] hover:text-destructive`}
                        disabled={busy || !canDelete} aria-label={$ui("Delete {{value0}}", { value0: name })}
                        title={$ui(canDelete ? "Delete reviewer" : "Add an AND or OR step to save this flow.")}
                        onClick={() => onDeleteReviewer(step, reviewerIndex)}>
                        <i className="ri-delete-bin-line" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {!rows.length && <tr><td colSpan={8} className="p-5 text-center text-[#566074]">{$ui("No records found")}</td></tr>}
          </tbody>
        </table>
      </div>
      <button type="button" id={addStepId}
        className="inline-flex min-h-[44px] items-center gap-1 rounded-[10px] px-3 text-[15px] font-semibold text-[#2b52d1] hover:bg-[#e4eafc] disabled:opacity-50 print:hidden"
        disabled={busy || flow.steps.length >= 20} onClick={() => onAddStep(addStepId)}>
        <i className="ri-add-line" aria-hidden="true" />{$ui("Add step")}
      </button>
    </>
  );
}
