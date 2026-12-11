import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { AppRole } from "../../types";
import type { MatrixColumn, ReasonPolicy } from "./types";

interface ReasonPolicyCardProps {
  displayedColumns: MatrixColumn[];
  getReasonPolicy: (role: AppRole) => ReasonPolicy;
  onToggleReason: (role: AppRole, key: keyof ReasonPolicy) => void;
}

const REASON_COLUMNS: { key: keyof ReasonPolicy; label: string }[] = [
  { key: "late", label: "Late check-in reason" },
  { key: "early", label: "Early check-out reason" },
];

/**
 * The two attendance reason flags, edited per role in the same matrix.
 *
 * They are stored as their own `app_roles` columns rather than module grants, so
 * this card sits beside the module cards without pretending to be one.
 */
export const ReasonPolicyCard = memo(function ReasonPolicyCard({
  displayedColumns,
  getReasonPolicy,
  onToggleReason,
}: ReasonPolicyCardProps) {
  const $ui = useAppUiText();

  return (
    <section className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-lg overflow-hidden shadow-2xs">
      <div className="overflow-x-auto custom-scrollbar">
        <table className="w-full border-collapse text-xs min-w-[720px] table-fixed">
          <thead>
            <tr className="bg-gray-50 dark:bg-slate-800/60 border-b border-gray-200 dark:border-slate-700">
              <th className="w-64 min-w-[240px] p-3.5 text-left sticky left-0 z-10 bg-gray-50 dark:bg-slate-800 border-r border-gray-200 dark:border-slate-700">
                <div className="flex items-center gap-2">
                  <i className="ri-time-line text-gray-500 dark:text-slate-400" />
                  <span className="font-bold text-foreground truncate">{$ui("Attendance Reason Rules")}</span>
                </div>
              </th>

              {REASON_COLUMNS.map((column) => (
                <th key={column.key} className="p-3.5 text-center font-medium text-gray-700 dark:text-slate-300">
                  {$ui(column.label)}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
            {displayedColumns.map(({ role }) => {
              const policy = getReasonPolicy(role);

              return (
                <tr key={role.id} className="hover:bg-gray-50/70 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="p-3.5 sticky left-0 z-10 bg-white dark:bg-slate-900 border-r border-gray-100 dark:border-slate-800">
                    <span className="flex items-center gap-1.5 font-medium text-gray-600 dark:text-slate-300">
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: role.color || "#253C7D" }}
                      />
                      {role.name}
                    </span>
                  </td>

                  {REASON_COLUMNS.map((column) => {
                    const isChecked = policy[column.key];
                    const label = $ui("{{value0}} {{value1}} for {{value2}}", {
                      value0: isChecked ? "Revoke" : "Grant",
                      value1: `${$ui(column.label)} - ${role.name}`,
                      value2: role.name,
                    });
                    return (
                      <td key={column.key} className="p-3.5 text-center align-middle">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={isChecked}
                          aria-label={label}
                          title={label}
                          onClick={() => onToggleReason(role, column.key)}
                          className={`mx-auto flex w-5 h-5 rounded border-2 items-center justify-center transition-all cursor-pointer ${
                            isChecked
                              ? "bg-emerald-500 border-emerald-500 text-white shadow-2xs"
                              : "bg-white dark:bg-slate-900 border-gray-300 dark:border-slate-600 hover:border-emerald-400"
                          }`}
                        >
                          {isChecked && <i className="ri-check-line text-[11px] font-bold text-white" />}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
});
