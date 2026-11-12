import { memo } from "react";
import type { BranchApprovalFlowTableProps } from "./types";

export const BranchApprovalFlowTable = memo(function BranchApprovalFlowTable({
  steps,
  canManage,
  onAddStep,
  onEditStep,
  onDeleteStep,
}: BranchApprovalFlowTableProps) {
  return (
    <div className="w-full overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-t">
      <table className="w-full text-left text-xs border-collapse">
        <thead className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-semibold">
          <tr>
            <th className="py-2.5 px-3 w-12 text-center">No.</th>
            <th className="py-2.5 px-3">Approval condition</th>
            <th className="py-2.5 px-3">Flow title</th>
            <th className="py-2.5 px-3">Flow Type</th>
            <th className="py-2.5 px-3">Description</th>
            <th className="py-2.5 px-3">Condition</th>
            <th className="py-2.5 px-3">Step</th>
            <th className="py-2.5 px-3">Expired hours</th>
            <th className="py-2.5 px-3 text-center w-28">Display in print</th>
            <th className="py-2.5 px-3 w-16 text-center">
              {canManage && (
                <button
                  type="button"
                  onClick={onAddStep}
                  className="text-[#29ABE2] hover:text-sky-600 transition-transform hover:scale-110 cursor-pointer text-base"
                  title="Add flow step"
                >
                  <i className="ri-add-circle-line text-lg" />
                </button>
              )}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
          {steps.length === 0 ? (
            <tr>
              <td colSpan={10} className="py-8 text-center text-slate-400 font-medium text-xs">
                No records found
              </td>
            </tr>
          ) : (
            steps.map((st, idx) => (
              <tr
                key={st.id || idx}
                className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 text-slate-700 dark:text-slate-300 transition-colors"
              >
                <td className="py-2.5 px-3 text-center text-slate-500">{idx + 1}</td>
                <td className="py-2.5 px-3 font-bold text-slate-800 dark:text-slate-100">
                  {idx === 0 ? "" : (st.conditionPrefix || st.approvalCondition || "OR")}
                </td>
                <td className="py-2.5 px-3">{st.flowTitle || "Notified to"}</td>
                <td className="py-2.5 px-3">{st.flowType || "Employee"}</td>
                <td className="py-2.5 px-3">
                  <span className="px-2.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-normal border border-slate-200/60 dark:border-slate-700">
                    {st.description}
                  </span>
                </td>
                <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{st.condition || ">=0"}</td>
                <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{st.step || 1}</td>
                <td className="py-2.5 px-3 text-slate-500">{st.expiredHours || ""}</td>
                <td className="py-2.5 px-3 text-center">
                  {st.displayInPrint ? (
                    <i className="ri-check-line text-slate-500 dark:text-slate-300 font-bold text-sm" />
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
                        className="text-slate-400 hover:text-sky-600 cursor-pointer p-0.5"
                        title="Edit step"
                      >
                        <i className="ri-edit-line text-xs" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteStep(idx)}
                        className="text-slate-400 hover:text-rose-600 cursor-pointer p-0.5"
                        title="Delete step"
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
