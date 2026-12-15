import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState } from "react";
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
}

export function LeaveFormApproversSection({
  supervisorName,
  headOfDepartmentName,
  hrApprovers = [],
  selectedEmployee,
  employees = [],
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
  } = useApproverSteps({
    selectedEmployee,
    supervisorName,
    headOfDepartmentName,
    hrApprovers,
    employees,
  });

  return (
    <LeaveFormSection title="APPROVERS INFO">
      <div className="mb-4 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          {hasBoth && (
            <span
              className={`px-2.5 py-1 rounded-lg border text-[10px] sm:text-[10.5px] font-bold inline-flex items-center gap-1 shadow-2xs ${
                activeCondition === "OR"
                  ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800"
                  : "bg-blue-50 text-primary border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800"
              }`}
            >
              <i className={`${activeCondition === "OR" ? "ri-git-branch-line" : "ri-git-commit-line"} text-xs`} />
              <span>{activeCondition === "OR" ? $ui("OR (Either Approves)") : $ui("AND (2-Step Sequential)")}</span>
            </span>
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
          buName={buName}
        />
      ) : (
        <ApproversCardsView
          steps={steps}
          hasBoth={hasBoth}
          activeCondition={activeCondition}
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
