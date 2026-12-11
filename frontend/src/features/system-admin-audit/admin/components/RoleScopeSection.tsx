import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useCallback } from "react";
import type { RoleFormState } from "../types";
import { ACTION_OVERRIDES, VISIBILITY_OVERRIDES } from "../constants";
import { RoleScopeGroup, type ScopeGroup } from "./RoleScopeGroup";

interface RoleScopeSectionProps {
  roleForm: RoleFormState;
  setRoleForm: React.Dispatch<React.SetStateAction<RoleFormState>>;
}

export const RoleScopeSection = memo(function RoleScopeSection({
  roleForm,
  setRoleForm,
}: RoleScopeSectionProps) {
  const $ui = useAppUiText();
  const [activeSubTab, setActiveSubTab] = useState<"action" | "visibility">("action");

  const actionItems = ACTION_OVERRIDES;
  const visibilityItems = VISIBILITY_OVERRIDES;

  const actionGrantedCount = actionItems.filter((o) => roleForm[o.key]).length;
  const visibilityGrantedCount = visibilityItems.filter((o) => roleForm[o.key]).length;

  const handleToggle = useCallback((key: string) => {
    setRoleForm((prev) => ({
      ...prev,
      [key]: !(prev as any)[key],
    }));
  }, [setRoleForm]);

  const toggleAllInSubTab = (grantAll: boolean) => {
    const items = activeSubTab === "action" ? actionItems : visibilityItems;
    setRoleForm((prev) => {
      const updated = { ...prev };
      items.forEach((item) => {
        (updated as any)[item.key] = grantAll;
      });
      return updated;
    });
  };

  const actionGroups: ScopeGroup[] = [
    {
      title: "Leave Reviewer Authority & Approvals",
      icon: "ri-calendar-check-line",
      items: [
        ...visibilityItems.filter((i) => i.key.startsWith("leave_view_")),
        ...actionItems.filter((i) => i.key.startsWith("leave_")),
      ],
    },
    {
      title: "Recruitment & Candidate Pipeline",
      icon: "ri-user-add-line",
      items: actionItems.filter((i) => i.key === "candidates_manage" || i.key.startsWith("hiring_requests_")),
    },
    {
      title: "Candidate Offer Signatures",
      icon: "ri-quill-pen-line",
      items: actionItems.filter((i) => i.key.startsWith("candidate_approval_")),
    },
    {
      title: "Attendance Reason Rules",
      icon: "ri-time-line",
      items: actionItems.filter((i) => i.key === "attendance_late_reason" || i.key === "attendance_early_reason"),
    },
    {
      title: "General & Operational Actions",
      icon: "ri-tools-line",
      items: actionItems.filter(
        (i) =>
          !i.key.startsWith("leave_") &&
          !i.key.startsWith("hiring_requests_") &&
          !i.key.startsWith("candidate_approval_") &&
          i.key !== "attendance_late_reason" &&
          i.key !== "attendance_early_reason" &&
          i.key !== "candidates_manage"
      ),
    },
  ];

  const visibilityGroups: ScopeGroup[] = [
    {
      title: "Leave & Attendance Visibility",
      icon: "ri-time-line",
      items: visibilityItems.filter((i) => i.key.startsWith("leave_") || i.key.startsWith("attendance_")),
    },
    {
      title: "Payroll & Compensation Visibility",
      icon: "ri-money-dollar-circle-line",
      items: visibilityItems.filter((i) => i.key.startsWith("payroll_")),
    },
    {
      title: "Performance, Disciplinary & Tasks",
      icon: "ri-survey-line",
      items: visibilityItems.filter(
        (i) =>
          i.key.startsWith("performance_") ||
          i.key.startsWith("disciplinary_") ||
          i.key.startsWith("task_")
      ),
    },
    {
      title: "Self-Service & Other Overrides",
      icon: "ri-user-shared-line",
      items: visibilityItems.filter(
        (i) =>
          !i.key.startsWith("leave_") &&
          !i.key.startsWith("attendance_") &&
          !i.key.startsWith("payroll_") &&
          !i.key.startsWith("performance_") &&
          !i.key.startsWith("disciplinary_") &&
          !i.key.startsWith("task_")
      ),
    },
  ];

  const currentGroups = activeSubTab === "action" ? actionGroups : visibilityGroups;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-border pb-2">
        <div className="flex items-center gap-4 text-xs">
          <button
            type="button"
            onClick={() => setActiveSubTab("action")}
            className={`pb-1.5 font-semibold border-b-2 cursor-pointer transition-colors ${
              activeSubTab === "action"
                ? "border-primary text-primary dark:border-sky-400 dark:text-sky-400"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >{$ui("Approval Authority (")}{actionGrantedCount}/{actionItems.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab("visibility")}
            className={`pb-1.5 font-semibold border-b-2 cursor-pointer transition-colors ${
              activeSubTab === "visibility"
                ? "border-primary text-primary dark:border-sky-400 dark:text-sky-400"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >{$ui("Visibility Overrides (")}{visibilityGrantedCount}/{visibilityItems.length})
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => toggleAllInSubTab(true)}
            className="text-primary dark:text-sky-400 font-medium hover:underline cursor-pointer text-[11px]"
          >{$ui("Select All")}</button>
          <span className="text-gray-300 dark:text-foreground">·</span>
          <button
            type="button"
            onClick={() => toggleAllInSubTab(false)}
            className="text-muted-foreground font-medium hover:underline cursor-pointer text-[11px]"
          >{$ui("Clear")}</button>
        </div>
      </div>

      <div className="space-y-4 max-h-[360px] overflow-y-auto pr-1 custom-scrollbar">
        {currentGroups.map((grp) => (
          <RoleScopeGroup
            key={grp.title}
            group={grp}
            roleForm={roleForm}
            onToggle={handleToggle}
          />
        ))}
      </div>
    </div>
  );
});
