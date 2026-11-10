import React from "react";
import type { LeaveApprovalFlowStep } from "../../services/leaveApprovalGroupService";

interface Props {
  steps: LeaveApprovalFlowStep[];
  hasBoth: boolean;
  activeCondition: "OR" | "AND";
  onConditionChange: (cond: "OR" | "AND") => void;
  buName?: string;
}

function getInitials(name: string) {
  const parts = (name || "").split(" ").filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  return ((name || "")[0] || "A").toUpperCase();
}

export function ApproversTableView({
  steps,
  hasBoth,
  activeCondition,
  onConditionChange,
  buName,
}: Props) {
  return (
    <div className="w-full overflow-x-auto rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
      <table className="w-full text-left text-xs border-collapse">
        <thead className="bg-slate-50/80 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 font-bold">
          <tr>
            <th className="py-2.5 px-3 w-12 text-center">No.</th>
            <th className="py-2.5 px-3 w-36">Approval condition</th>
            <th className="py-2.5 px-3 w-32">Flow title</th>
            <th className="py-2.5 px-3 w-48">Flow Type</th>
            <th className="py-2.5 px-3">Description</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
          {steps.length === 0 ? (
            <tr>
              <td colSpan={5} className="py-6 text-center text-slate-400 text-xs italic">
                No approval steps configured for {buName || "this Business Unit"}.
              </td>
            </tr>
          ) : (
            steps.map((st, idx) => {
              const condition = idx === 0 ? "" : (st.conditionPrefix || st.approvalCondition || "AND");
              const isCC = condition.toUpperCase() === "CC";
              const isToggleable = hasBoth && (condition === "OR" || condition === "AND");

              return (
                <tr
                  key={st.id || idx}
                  className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 text-slate-700 dark:text-slate-300 transition-colors"
                >
                  <td className="py-2.5 px-3 text-center text-slate-500 font-medium">
                    {idx + 1}
                  </td>
                  <td className="py-2.5 px-3">
                    {condition && (
                      isToggleable ? (
                        <button
                          type="button"
                          onClick={() => onConditionChange(activeCondition === "OR" ? "AND" : "OR")}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold transition-all cursor-pointer border ${
                            condition === "OR"
                              ? "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-800 hover:bg-amber-100"
                              : "bg-blue-50 dark:bg-blue-950/60 text-[#253C7D] dark:text-blue-300 border-blue-300 dark:border-blue-800 hover:bg-blue-100"
                          }`}
                          title="Click to toggle condition between OR and AND"
                        >
                          <span>{condition}</span>
                          <i className="ri-arrow-left-right-line text-[10px] opacity-75" />
                        </button>
                      ) : (
                        <span
                          className={`font-bold text-xs ${
                            isCC
                              ? "inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 font-bold"
                              : condition === "OR"
                              ? "text-amber-600 dark:text-amber-400 font-bold"
                              : "text-slate-900 dark:text-white font-bold"
                          }`}
                        >
                          {condition}
                        </span>
                      )
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 font-medium">
                    {st.flowTitle || "Notified to"}
                  </td>
                  <td className="py-2.5 px-3 text-slate-700 dark:text-slate-200 font-medium">
                    {st.flowType || "Supervisor"}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {st.avatarUrl ? (
                        <img
                          src={st.avatarUrl}
                          alt={st.description}
                          className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700 shadow-2xs"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full border border-slate-200/80 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs text-slate-700 dark:text-slate-200 font-bold text-xs">
                          {getInitials(st.description)}
                        </div>
                      )}
                      <div className="flex flex-col min-w-0">
                        <span className="font-semibold text-xs text-slate-900 dark:text-white truncate leading-tight">
                          {st.description}
                        </span>
                        {st.position && (
                          <span className="text-[11px] font-medium text-[#0284c7] dark:text-[#38bdf8] truncate leading-tight">
                            {st.position}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
