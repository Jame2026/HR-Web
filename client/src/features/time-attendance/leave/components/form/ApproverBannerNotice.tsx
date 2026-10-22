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
  if (hasBoth && activeCondition === "OR") {
    return (
      <div className="text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-2 px-3 py-2 bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/50 rounded-xl shadow-2xs">
        <i className="ri-information-line text-amber-600 dark:text-amber-400 text-sm shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <p>
            <strong>OR Approval Condition:</strong> Both <strong>{resolvedSupervisor}</strong> (Supervisor) and <strong>{resolvedHod}</strong> (Head of Department) are notified. Whatever each one approves is <strong>OKAY</strong>.
          </p>
          <p className="text-[10.5px] text-amber-700 dark:text-amber-300 font-medium">
            Every condition is automatically <strong>CC&apos;d to HR Department</strong> for review.
          </p>
        </div>
      </div>
    );
  }

  if (hasBoth && activeCondition === "AND") {
    return (
      <div className="text-[11px] text-blue-900 dark:text-blue-200 flex items-start gap-2 px-3 py-2 bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/50 rounded-xl shadow-2xs">
        <i className="ri-information-line text-[#253C7D] dark:text-blue-400 text-sm shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <p>
            <strong>AND Approval Condition (2-Step):</strong> Step 1 checking by <strong>{resolvedSupervisor}</strong> (Supervisor) &rarr; Step 2 final approval by <strong>{resolvedHod}</strong> (Head of Department).
          </p>
          <p className="text-[10.5px] text-blue-700 dark:text-blue-300 font-medium">
            Every condition is automatically <strong>CC&apos;d to HR Department</strong> for review.
          </p>
        </div>
      </div>
    );
  }

  if (!hasBoth && hasSupervisor) {
    return (
      <div className="text-[11px] text-slate-700 dark:text-slate-300 flex items-start gap-2 px-3 py-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-xl shadow-2xs">
        <i className="ri-information-line text-[#253C7D] dark:text-blue-400 text-sm shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <p>
            <strong>Single Approval Condition:</strong> Approved by <strong>{resolvedSupervisor}</strong> (Supervisor).
          </p>
          <p className="text-[10.5px] text-slate-500 dark:text-slate-400 font-medium">
            Automatically <strong>CC&apos;d to HR Department</strong> for review.
          </p>
        </div>
      </div>
    );
  }

  return null;
}
