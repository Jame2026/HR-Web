import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { BenefitPlan, Enrollment } from "../types";
import { EnrollmentFilterBar } from "../components/EnrollmentFilterBar";
import { EnrollmentTableView } from "../components/EnrollmentTableView";

interface EnrollmentTabProps {
  enrollments: Enrollment[];
  filteredEnrollments: Enrollment[];
  plans: BenefitPlan[];
  departments: string[];
  canManage: boolean;
  enrollSearchQuery: string;
  setEnrollSearchQuery: (q: string) => void;
  enrollPlanFilter: string;
  setEnrollPlanFilter: (p: string) => void;
  enrollStatusFilter: string;
  setEnrollStatusFilter: (s: string) => void;
  enrollDeptFilter: string;
  setEnrollDeptFilter: (d: string) => void;
  onToggleEnrollmentStatus: (enrollment: Enrollment) => void;
  onOpenEnrollModal: () => void;
}

export const EnrollmentTab = memo(function EnrollmentTab({
  filteredEnrollments,
  plans,
  departments,
  canManage,
  enrollSearchQuery,
  setEnrollSearchQuery,
  enrollPlanFilter,
  setEnrollPlanFilter,
  enrollStatusFilter,
  setEnrollStatusFilter,
  enrollDeptFilter,
  setEnrollDeptFilter,
  onToggleEnrollmentStatus,
  onOpenEnrollModal,
}: EnrollmentTabProps) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-6">
      <EnrollmentFilterBar
        plans={plans}
        departments={departments}
        enrollSearchQuery={enrollSearchQuery}
        setEnrollSearchQuery={setEnrollSearchQuery}
        enrollPlanFilter={enrollPlanFilter}
        setEnrollPlanFilter={setEnrollPlanFilter}
        enrollStatusFilter={enrollStatusFilter}
        setEnrollStatusFilter={setEnrollStatusFilter}
        enrollDeptFilter={enrollDeptFilter}
        setEnrollDeptFilter={setEnrollDeptFilter}
      />

      {filteredEnrollments.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-3xl border border-border shadow-2xs">
          <div className="w-14 h-14 bg-muted text-muted-foreground rounded-2xl flex items-center justify-center text-3xl mx-auto mb-3">
            <i className="ri-user-unfollow-line" />
          </div>
          <h3 className="text-base font-bold text-foreground">{$ui("No Enrollment Records Found")}</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">{$ui("No staff members match the selected filters or search query.")}</p>
          <button
            type="button"
            onClick={onOpenEnrollModal}
            className="mt-4 px-4 py-2 bg-primary text-primary-foreground text-xs font-bold rounded-xl shadow-xs hover:bg-primary transition-all cursor-pointer"
          >{$ui("+ Enroll Staff Member")}</button>
        </div>
      ) : (
        <EnrollmentTableView
          enrollments={filteredEnrollments}
          canManage={canManage}
          onToggleEnrollmentStatus={onToggleEnrollmentStatus}
        />
      )}
    </div>
  );
});
