import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { LeaveApprovalFlowStep } from "../../services/leaveApprovalGroupService";

interface Props {
  steps: Pick<LeaveApprovalFlowStep, "id" | "conditionPrefix" | "approvalCondition" | "flowType" | "description" | "avatarUrl" | "position">[];
  hasBoth?: boolean;
  activeCondition?: "OR" | "AND";
  onConditionChange?: (cond: "OR" | "AND") => void;
  notificationPreview?: boolean;
}

function getInitials(name: string) {
  const parts = name.split(" ").filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  return (name[0] || "A").toUpperCase();
}

export function ApproversCardsView({
  steps,
  hasBoth,
  activeCondition,
  onConditionChange,
  notificationPreview = false,
}: Props) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-1.5">
      {steps.map((st, idx) => {
        const condition = idx === 0 ? "" : (st.conditionPrefix || st.approvalCondition || "AND");
        const isCC = notificationPreview ? st.approvalCondition === "CC" : condition.toUpperCase() === "CC";
        const initials = getInitials(st.description);

        return (
          <React.Fragment key={st.id || idx}>
            {idx > 0 && (
              <div className="relative flex items-center justify-center py-0.5">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-border" />
                </div>
                {hasBoth && (condition === "OR" || condition === "AND") ? (
                  <button
                    type="button"
                    onClick={() => onConditionChange?.(activeCondition === "OR" ? "AND" : "OR")}
                    className={`relative px-2.5 py-0.5 rounded-full border text-[9.5px] font-bold uppercase tracking-widest shadow-2xs transition-all cursor-pointer flex items-center gap-1 ${
                      condition === "OR"
                        ? "bg-amber-50 dark:bg-amber-950 border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300 hover:bg-amber-100"
                        : "bg-blue-50 dark:bg-blue-950 border-blue-300 dark:border-blue-800 text-primary dark:text-blue-300 hover:bg-blue-100"
                    }`}
                    title={$ui("Click to toggle condition between OR and AND")}
                  >
                    <span>{condition}</span>
                    <i className="ri-arrow-left-right-line text-[9px]" />
                  </button>
                ) : (
                  <div
                    className={`relative px-2.5 py-0.5 rounded-full bg-white border text-[9.5px] font-bold uppercase tracking-widest shadow-2xs ${
                      isCC
                        ? "border-sky-200 dark:border-sky-800 text-sky-600 dark:text-sky-300"
                        : condition === "OR"
                        ? "border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400"
                        : "border-border text-foreground"
                    }`}
                  >
                    {condition}
                  </div>
                )}
              </div>
            )}

            <div className="rounded-xl border border-border bg-card p-2 sm:p-2.5 flex items-center justify-between gap-2 shadow-2xs hover:border-input dark:hover:border-slate-700 transition-all">
              <div className="flex items-center gap-2.5 min-w-0">
                {st.avatarUrl ? (
                  <img
                    src={st.avatarUrl}
                    alt={st.description}
                    className="w-9 h-9 rounded-full object-cover shrink-0 border border-border shadow-2xs"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full border border-border bg-muted flex items-center justify-center shrink-0 overflow-hidden shadow-2xs">
                    <span className="font-bold text-xs text-foreground">
                      {initials}
                    </span>
                  </div>
                )}

                <div className="min-w-0">
                  <div className={`font-bold text-xs text-foreground ${notificationPreview ? "break-words" : "truncate"}`}>
                    {st.description}
                  </div>
                  <div className="text-[11px] font-medium text-[#0284c7] dark:text-[#38bdf8] truncate leading-tight">
                    {st.position || st.flowType || $ui("Approver")}
                  </div>
                </div>
              </div>

              <div className="shrink-0">
                {isCC ? (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-50 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300 border border-sky-200 dark:border-sky-800/80 flex items-center gap-1 shadow-2xs">
                    <i className="ri-notification-3-line text-[11px] text-sky-600 dark:text-sky-400" />
                    <span>{$ui(notificationPreview ? "CC · Notify only" : "CC / Reviewed")}</span>
                  </span>
                ) : hasBoth && activeCondition === "OR" ? (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800/80 flex items-center gap-1 shadow-2xs">
                    <i className="ri-time-line text-[11px] text-amber-600" />
                    <span>{$ui("Pending Approval (Either)")}</span>
                  </span>
                ) : hasBoth && activeCondition === "AND" ? (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800/80 flex items-center gap-1 shadow-2xs">
                    <i className="ri-time-line text-[11px] text-primary dark:text-blue-300" />
                    <span>{idx === 0 ? $ui("Step 1: Checking") : $ui("Step 2: Approved")}</span>
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800/80 flex items-center gap-1 shadow-2xs">
                    <i className="ri-time-line text-[11px] text-amber-600" />
                    <span>{$ui("Pending Approval")}</span>
                  </span>
                )}
              </div>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
}
