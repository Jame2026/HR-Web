import React, { useState } from "react";
import type { Employee } from "../../types";
import { useApproverSteps } from "./useApproverSteps";
import { ApproversTableView } from "./ApproversTableView";
import { ApproversCardsView } from "./ApproversCardsView";
import { ApproverBannerNotice } from "./ApproverBannerNotice";

interface LeaveFormApproversSectionProps {
  lineManager?: Employee | null;
  myApproverName?: string;
  supervisorName?: string;
  headOfDepartmentName?: string;
  hrApprovers?: Employee[];
  selectedEmployee?: Employee | null;
  employees?: Employee[];
  approvalCondition?: "OR" | "AND";
  onApprovalConditionChange?: (condition: "OR" | "AND") => void;
}

export function LeaveFormApproversSection({
  lineManager,
  myApproverName,
  supervisorName,
  headOfDepartmentName,
  hrApprovers = [],
  selectedEmployee,
  employees = [],
  approvalCondition,
  onApprovalConditionChange,
}: LeaveFormApproversSectionProps) {
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");

  const {
    steps,
    matchedGroupName,
    hasBoth,
    hasSupervisor,
    resolvedSupervisor,
    resolvedHod,
    buName,
    activeCondition,
    handleConditionChange,
  } = useApproverSteps({
    selectedEmployee,
    supervisorName,
    headOfDepartmentName,
    hrApprovers,
    employees,
    approvalCondition,
    onApprovalConditionChange,
  });

  return (
    <div className="my-2 space-y-2 w-full font-sans">
      {/* Header with Title, BU indicator, Condition Toggle, and View Mode Toggle */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="text-[11px] sm:text-xs font-bold text-slate-800 dark:text-slate-200">
            Approvers Info
          </h3>

          {buName && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] sm:text-[10.5px] font-semibold bg-blue-50 dark:bg-blue-950/40 text-[#253C7D] dark:text-blue-300 border border-blue-200/80 dark:border-blue-900/60 shadow-2xs">
              <i className="ri-building-line text-xs" />
              <span>BU: <strong className="font-bold">{buName}</strong></span>
            </span>
          )}

          {matchedGroupName && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] sm:text-[10.5px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-900/60 shadow-2xs">
              <i className="ri-flow-chart text-xs" />
              <span>Flow: <strong className="font-bold">{matchedGroupName}</strong></span>
            </span>
          )}

          {hasBoth && (
            <div className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 shadow-2xs">
              <button
                type="button"
                onClick={() => handleConditionChange("OR")}
                className={`px-2 py-0.5 rounded text-[10px] sm:text-[10.5px] font-bold transition-all flex items-center gap-1 cursor-pointer ${
                  activeCondition === "OR"
                    ? "bg-amber-500 text-white shadow-2xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
                title="OR Condition: Either Supervisor or Head of Department can approve (OKAY if either approves)"
              >
                <i className="ri-git-branch-line text-xs" />
                <span>OR (Either Approves)</span>
              </button>
              <button
                type="button"
                onClick={() => handleConditionChange("AND")}
                className={`px-2 py-0.5 rounded text-[10px] sm:text-[10.5px] font-bold transition-all flex items-center gap-1 cursor-pointer ${
                  activeCondition === "AND"
                    ? "bg-[#253C7D] text-white shadow-2xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
                title="AND Condition: 2-step (Step 1 Supervisor checking, Step 2 Head of Department approved)"
              >
                <i className="ri-git-commit-line text-xs" />
                <span>AND (2-Step Sequential)</span>
              </button>
            </div>
          )}

          {!hasBoth && hasSupervisor && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] sm:text-[10.5px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shadow-2xs">
              <i className="ri-user-check-line text-xs" />
              <span>1-Step Approval (Supervisor + CC to HR)</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
          <button
            type="button"
            onClick={() => setViewMode("table")}
            className={`px-2 py-0.5 rounded text-[10px] sm:text-[10.5px] font-semibold transition-colors flex items-center gap-1 cursor-pointer ${
              viewMode === "table"
                ? "bg-white dark:bg-slate-900 text-[#253C7D] dark:text-blue-300 shadow-2xs font-bold"
                : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            }`}
          >
            <i className="ri-table-line text-xs" />
            <span>Table</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("cards")}
            className={`px-2 py-0.5 rounded text-[10px] sm:text-[10.5px] font-semibold transition-colors flex items-center gap-1 cursor-pointer ${
              viewMode === "cards"
                ? "bg-white dark:bg-slate-900 text-[#253C7D] dark:text-blue-300 shadow-2xs font-bold"
                : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            }`}
          >
            <i className="ri-layout-grid-line text-xs" />
            <span>Cards</span>
          </button>
        </div>
      </div>

      {viewMode === "table" ? (
        <ApproversTableView
          steps={steps}
          hasBoth={hasBoth}
          activeCondition={activeCondition}
          onConditionChange={handleConditionChange}
          buName={buName}
        />
      ) : (
        <ApproversCardsView
          steps={steps}
          hasBoth={hasBoth}
          activeCondition={activeCondition}
          onConditionChange={handleConditionChange}
        />
      )}

      <ApproverBannerNotice
        hasBoth={hasBoth}
        hasSupervisor={hasSupervisor}
        activeCondition={activeCondition}
        resolvedSupervisor={resolvedSupervisor}
        resolvedHod={resolvedHod}
      />
    </div>
  );
}
