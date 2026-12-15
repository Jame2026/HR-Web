import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { LeaveApprovalFlowStep } from "../../services/leaveApprovalGroupService";

interface Props {
  steps: Pick<LeaveApprovalFlowStep, "id" | "conditionPrefix" | "approvalCondition" | "flowTitle" | "flowType" | "description" | "avatarUrl" | "position">[];
  hasBoth?: boolean;
  activeCondition?: "OR" | "AND";
  onConditionChange?: (cond: "OR" | "AND") => void;
  showFirstCondition?: boolean;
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
  showFirstCondition = false,
  buName,
}: Props) {
  const $ui = useAppUiText();
  return (
    <div className="w-full overflow-x-auto rounded-xl border border-border bg-card shadow-2xs">
      <table className="w-full text-left text-xs border-collapse">
        <thead className="bg-muted border-b border-border text-foreground font-bold">
          <tr>
            <th className="py-2.5 px-3 w-12 text-center">{$ui("No.", { context: "row_number" })}</th>
            <th className="py-2.5 px-3 w-36">{$ui("Approval condition")}</th>
            <th className="py-2.5 px-3 w-32">{$ui("Flow title")}</th>
            <th className="py-2.5 px-3 w-48">{$ui("Flow Type")}</th>
            <th className="py-2.5 px-3">{$ui("Description")}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border bg-card">
          {steps.length === 0 ? (
            <tr>
              <td colSpan={5} className="py-6 text-center text-muted-foreground text-xs italic">{$ui("No approval steps configured for")}{buName || $ui("this Business Unit")}.
              </td>
            </tr>
          ) : (
            steps.map((st, idx) => {
              const condition = idx === 0 && !showFirstCondition ? "" : (st.conditionPrefix || st.approvalCondition || "AND");
              const isCC = condition.toUpperCase() === "CC";
              const isToggleable = hasBoth && (condition === "OR" || condition === "AND");

              return (
                <tr
                  key={st.id || idx}
                  className="hover:bg-accent text-foreground transition-colors"
                >
                  <td className="py-2.5 px-3 text-center text-muted-foreground font-medium">
                    {idx + 1}
                  </td>
                  <td className="py-2.5 px-3">
                    {condition && (
                      isToggleable ? (
                        <button
                          type="button"
                          onClick={() => onConditionChange?.(activeCondition === "OR" ? "AND" : "OR")}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold transition-all cursor-pointer border ${
                            condition === "OR"
                              ? "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-800 hover:bg-amber-100"
                              : "bg-blue-50 dark:bg-blue-950/60 text-primary dark:text-blue-300 border-blue-300 dark:border-blue-800 hover:bg-blue-100"
                          }`}
                          title={$ui("Click to toggle condition between OR and AND")}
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
                              : "text-foreground font-bold"
                          }`}
                        >
                          {condition}
                        </span>
                      )
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-foreground font-medium">
                    {st.flowTitle || $ui("Notified to")}
                  </td>
                  <td className="py-2.5 px-3 text-foreground font-medium">
                    {st.flowType || $ui("Supervisor")}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {st.avatarUrl ? (
                        <img
                          src={st.avatarUrl}
                          alt={st.description}
                          className="w-8 h-8 rounded-full object-cover shrink-0 border border-border shadow-2xs"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full border border-border bg-muted flex items-center justify-center shrink-0 overflow-hidden shadow-2xs text-foreground font-bold text-xs">
                          {$ui(getInitials(st.description))}
                        </div>
                      )}
                      <div className="flex flex-col min-w-0">
                        <span className={`font-semibold text-xs text-foreground leading-tight ${showFirstCondition ? "break-words" : "truncate"}`}>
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
