import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { BenefitPlan, Enrollment, BenefitTabKey } from "../types";
import { BenefitsExportMenu } from "./BenefitsExportMenu";

interface BenefitsHeaderProps {
  canManage: boolean;
  onExportCSV?: () => void;
  onOpenNewPlanModal: () => void;
  onOpenEnrollModal: () => void;
  tab?: BenefitTabKey;
  plans?: BenefitPlan[];
  enrollments?: Enrollment[];
}

export const BenefitsHeader = memo(function BenefitsHeader({
  canManage,
  onOpenNewPlanModal,
  onOpenEnrollModal,
  tab = "plans",
  plans = [],
  enrollments = [],
}: BenefitsHeaderProps) {
  const $ui = useAppUiText();
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
      <div>
        <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">
          <span>{$ui("Compensation & Perks")}</span>
          <i className="ri-arrow-right-s-line text-xs" />
          <span className="text-primary font-bold">{$ui("Benefits Administration")}</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight flex items-center gap-2.5">{$ui("Employee Benefits Hub")}<span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">{$ui("Healthcare & Perks")}</span>
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground mt-1">{$ui("Manage company health insurance plans, edit benefit programs, track employee coverage, and administer enrollment.")}</p>
      </div>

      {/* Header Action Buttons */}
      <div className="flex items-center gap-2.5 flex-wrap">
        {/* 3-Format Export Dropdown */}
        <BenefitsExportMenu
          tab={tab}
          plans={plans}
          enrollments={enrollments}
        />

        {canManage && (
          <button
            onClick={onOpenNewPlanModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-white border border-border hover:bg-accent text-foreground text-xs font-bold rounded-xl shadow-2xs transition-all cursor-pointer"
          >
            <i className="ri-add-line text-sm" />{$ui("New Plan")}</button>
        )}

        <button
          onClick={onOpenEnrollModal}
          className="inline-flex items-center gap-2 bg-primary hover:bg-primary text-primary-foreground px-4 py-2.5 rounded-xl text-xs sm:text-[13px] font-bold transition-all shadow-sm hover:shadow-md cursor-pointer active:scale-98"
        >
          <i className="ri-user-add-line text-base font-bold" />{$ui("Enroll Employees")}</button>
      </div>
    </div>
  );
});
