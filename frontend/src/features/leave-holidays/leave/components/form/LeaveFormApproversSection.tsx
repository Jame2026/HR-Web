import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState } from "react";
import type { Employee } from "../../types";
import { useApproverSteps } from "./useApproverSteps";
import { ApproversTableView } from "./ApproversTableView";
import { ApproversCardsView } from "./ApproversCardsView";
import { ApproverBannerNotice } from "./ApproverBannerNotice";
import { LeaveFormSection } from "./LeaveFormSection";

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
  const $ui = useAppUiText();
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");

  const {
    steps,
    hasBoth,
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
    <LeaveFormSection title="APPROVERS INFO">
      {/* Header with Title, BU indicator, Condition Toggle, and View Mode Toggle */}
      <div className="mb-4 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">

          {hasBoth && (
            <div className="inline-flex items-center gap-1 bg-muted p-0.5 rounded-lg border border-border shadow-2xs">
              <button
                type="button"
                onClick={() => handleConditionChange("OR")}
                className={`px-2 py-0.5 rounded text-[10px] sm:text-[10.5px] font-bold transition-all flex items-center gap-1 cursor-pointer ${
                  activeCondition === "OR"
                    ? "bg-amber-500 text-white shadow-2xs"
                    : "text-foreground hover:text-foreground dark:hover:text-white"
                }`}
                title={$ui("OR Condition: Either Supervisor or Head of Department can approve (OKAY if either approves)")}
              >
                <i className="ri-git-branch-line text-xs" />
                <span>{$ui("OR (Either Approves)")}</span>
              </button>
              <button
                type="button"
                onClick={() => handleConditionChange("AND")}
                className={`px-2 py-0.5 rounded text-[10px] sm:text-[10.5px] font-bold transition-all flex items-center gap-1 cursor-pointer ${
                  activeCondition === "AND"
                    ? "bg-primary text-primary-foreground shadow-2xs"
                    : "text-foreground hover:text-foreground dark:hover:text-white"
                }`}
                title={$ui("AND Condition: 2-step (Step 1 Supervisor checking, Step 2 Head of Department approved)")}
              >
                <i className="ri-git-commit-line text-xs" />
                <span>{$ui("AND (2-Step Sequential)")}</span>
              </button>
            </div>
          )}

        </div>

        <div className="flex items-center gap-1 bg-muted p-0.5 rounded-lg border border-border">
          <button
            type="button"
            onClick={() => setViewMode("table")}
            className={`px-2 py-0.5 rounded text-[10px] sm:text-[10.5px] font-semibold transition-colors flex items-center gap-1 cursor-pointer ${
              viewMode === "table"
                ? "bg-white text-primary dark:text-blue-300 shadow-2xs font-bold"
                : "text-muted-foreground hover:text-foreground dark:hover:text-slate-300"
            }`}
          >
            <i className="ri-table-line text-xs" />
            <span>{$ui("Table")}</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("cards")}
            className={`px-2 py-0.5 rounded text-[10px] sm:text-[10.5px] font-semibold transition-colors flex items-center gap-1 cursor-pointer ${
              viewMode === "cards"
                ? "bg-white text-primary dark:text-blue-300 shadow-2xs font-bold"
                : "text-muted-foreground hover:text-foreground dark:hover:text-slate-300"
            }`}
          >
            <i className="ri-layout-grid-line text-xs" />
            <span>{$ui("Cards")}</span>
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

      <div className="mt-3">
        <ApproverBannerNotice
          hasBoth={hasBoth}
          activeCondition={activeCondition}
          resolvedSupervisor={resolvedSupervisor}
          resolvedHod={resolvedHod}
        />
      </div>
    </LeaveFormSection>
  );
}
