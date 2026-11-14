import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";

interface Props {
  hasBoth: boolean;
  hasSupervisor: boolean;
  activeCondition: "OR" | "AND";
  resolvedSupervisor: string;
  resolvedHod: string;
}

export function ApproverBannerNotice({
  hasBoth,
  hasSupervisor,
  activeCondition,
  resolvedSupervisor,
  resolvedHod,
}: Props) {
  const $ui = useAppUiText();
  if (hasBoth && activeCondition === "OR") {
    return (
      <div className="text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-2 px-3 py-2 bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/50 rounded-xl shadow-2xs">
        <i className="ri-information-line text-amber-600 dark:text-amber-400 text-sm shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <p>
            <strong>{$ui("OR Approval Condition:")}</strong>{" "}{$ui("Both")}{" "}<strong>{resolvedSupervisor}</strong>{" "}{$ui("(Supervisor) and")}{" "}<strong>{resolvedHod}</strong>{" "}{$ui("(Head of Department) are notified. Whatever each one approves is")}{" "}<strong>{$ui("OKAY")}</strong>.
          </p>
          <p className="text-[10.5px] text-amber-700 dark:text-amber-300 font-medium">{$ui("Every condition is automatically")}<strong>{$ui("CC'd to HR Department")}</strong>{$ui("for review.")}</p>
        </div>
      </div>
    );
  }

  if (hasBoth && activeCondition === "AND") {
    return (
      <div className="text-[11px] text-blue-900 dark:text-blue-200 flex items-start gap-2 px-3 py-2 bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/50 rounded-xl shadow-2xs">
        <i className="ri-information-line text-primary dark:text-blue-400 text-sm shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <p>
            <strong>{$ui("AND Approval Condition (2-Step):")}</strong>{" "}{$ui("Step 1 checking by")}{" "}<strong>{resolvedSupervisor}</strong>{" "}{$ui("(Supervisor) &rarr; Step 2 final approval by")}{" "}<strong>{resolvedHod}</strong>{$ui("(Head of Department).")}</p>
          <p className="text-[10.5px] text-blue-700 dark:text-blue-300 font-medium">{$ui("Every condition is automatically")}<strong>{$ui("CC'd to HR Department")}</strong>{$ui("for review.")}</p>
        </div>
      </div>
    );
  }

  if (!hasBoth && hasSupervisor) {
    return (
      <div className="text-[11px] text-foreground flex items-start gap-2 px-3 py-2 bg-muted border border-border rounded-xl shadow-2xs">
        <i className="ri-information-line text-primary dark:text-blue-400 text-sm shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <p>
            <strong>{$ui("Single Approval Condition:")}</strong>{" "}{$ui("Approved by")}{" "}<strong>{resolvedSupervisor}</strong>{$ui("(Supervisor).")}</p>
          <p className="text-[10.5px] text-muted-foreground font-medium">{$ui("Automatically")}<strong>{$ui("CC'd to HR Department")}</strong>{$ui("for review.")}</p>
        </div>
      </div>
    );
  }

  return null;
}
