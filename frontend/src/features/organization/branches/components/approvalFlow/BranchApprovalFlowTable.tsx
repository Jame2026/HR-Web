import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { BranchApprovalFlowTableProps } from "./types";

export const BranchApprovalFlowTable = memo(function BranchApprovalFlowTable({
  steps,
  canManage,
  onAddStep,
  onEditStep,
  onDeleteStep,
}: BranchApprovalFlowTableProps) {
  const $ui = useAppUiText();
  return (
    <div className="w-full overflow-x-auto border border-border rounded-t">
      <table className="w-full text-left text-xs border-collapse">
        <thead className="bg-white border-b border-border text-foreground font-semibold">
          <tr>
            <th className="py-2.5 px-3 w-12 text-center">{$ui("No.")}</th>
            <th className="py-2.5 px-3">{$ui("Approval condition")}</th>
            <th className="py-2.5 px-3">{$ui("Flow title")}</th>
            <th className="py-2.5 px-3">{$ui("Flow Type")}</th>
            <th className="py-2.5 px-3">{$ui("Description")}</th>
            <th className="py-2.5 px-3">{$ui("Condition")}</th>
            <th className="py-2.5 px-3">{$ui("Step")}</th>
            <th className="py-2.5 px-3">{$ui("Expired hours")}</th>
            <th className="py-2.5 px-3 text-center w-28">{$ui("Display in print")}</th>
            <th className="py-2.5 px-3 w-16 text-center">
              {canManage && (
                <button
                  type="button"
                  onClick={onAddStep}
                  className="text-primary hover:text-sky-600 transition-transform hover:scale-110 cursor-pointer text-base"
                  title={$ui("Add flow step")}
                >
                  <i className="ri-add-circle-line text-lg" />
                </button>
              )}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border bg-white">
          {steps.length === 0 ? (
            <tr>
              <td colSpan={10} className="py-8 text-center text-muted-foreground font-medium text-xs">{$ui("No records found")}</td>
            </tr>
          ) : (
            steps.map((st, idx) => (
              <tr
                key={st.id || idx}
                className="hover:bg-accent text-foreground transition-colors"
              >
                <td className="py-2.5 px-3 text-center text-muted-foreground">{idx + 1}</td>
                <td className="py-2.5 px-3 font-bold text-foreground">
                  {idx === 0 ? "" : (st.conditionPrefix || st.approvalCondition || $ui("OR"))}
                </td>
                <td className="py-2.5 px-3">{st.flowTitle || $ui("Notified to")}</td>
                <td className="py-2.5 px-3">{st.flowType || $ui("Employee")}</td>
                <td className="py-2.5 px-3">
                  <span className="px-2.5 py-0.5 rounded bg-muted text-foreground text-xs font-normal border border-border">
                    {st.description}
                  </span>
                </td>
                <td className="py-2.5 px-3 text-foreground">{st.condition || ">=0"}</td>
                <td className="py-2.5 px-3 text-foreground">{st.step || 1}</td>
                <td className="py-2.5 px-3 text-muted-foreground">{st.expiredHours || ""}</td>
                <td className="py-2.5 px-3 text-center">
                  {st.displayInPrint ? (
                    <i className="ri-check-line text-muted-foreground font-bold text-sm" />
                  ) : (
                    <span className="text-slate-300">—</span>
                  )}
                </td>
                <td className="py-2.5 px-3 text-center">
                  {canManage && (
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onEditStep(idx)}
                        className="text-muted-foreground hover:text-sky-600 cursor-pointer p-0.5"
                        title={$ui("Edit step")}
                      >
                        <i className="ri-edit-line text-xs" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteStep(idx)}
                        className="text-muted-foreground hover:text-rose-600 cursor-pointer p-0.5"
                        title={$ui("Delete step")}
                      >
                        <i className="ri-delete-bin-line text-xs" />
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
});
