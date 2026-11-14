import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Review, Goal, Employee, PerformanceTab } from "../types";
import { PerformanceExportMenu } from "./PerformanceExportMenu";

interface PerformanceHeaderProps {
  canManage: boolean;
  onOpenAddGoal: () => void;
  onOpenSubmitReview: () => void;
  activeTab?: PerformanceTab;
  reviews?: Review[];
  goals?: Goal[];
  employees?: Employee[];
}

export const PerformanceHeader = memo(function PerformanceHeader({
  canManage,
  onOpenAddGoal,
  onOpenSubmitReview,
  activeTab = "reviews",
  reviews = [],
  goals = [],
  employees = [],
}: PerformanceHeaderProps) {
  const $ui = useAppUiText();
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
      <div>
        <h1
          className="text-2xl md:text-3xl font-bold text-[#1A1A1A]"
        >{$ui("Performance Reviews")}</h1>
        <p className="text-[13px] text-muted-foreground mt-1">
          {canManage
            ? $ui("Quarterly ratings, comments, and goals tracking")
            : $ui("Your quarterly ratings, comments, and goals")}
        </p>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <PerformanceExportMenu
          activeTab={activeTab}
          reviews={reviews}
          goals={goals}
          employees={employees}
        />

        {canManage && (
          <>
            <button
              onClick={onOpenAddGoal}
              className="inline-flex items-center gap-2 border border-primary text-primary px-4 py-2.5 rounded-lg text-[13px] font-semibold hover:bg-primary/5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <i className="ri-flag-line" />{$ui("Add Goal")}</button>
            <button
              onClick={onOpenSubmitReview}
              className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2.5 rounded-lg text-[13px] font-semibold hover:bg-[#1F336A] transition-colors whitespace-nowrap cursor-pointer"
            >
              <i className="ri-add-line" />{$ui("Submit Review")}</button>
          </>
        )}
      </div>
    </div>
  );
});
