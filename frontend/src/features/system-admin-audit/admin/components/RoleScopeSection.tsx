import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useCallback } from "react";
import type { RoleFormState } from "../types";
import { ACTION_OVERRIDES, VISIBILITY_OVERRIDES } from "../constants";
import { RoleScopeGroup, type ScopeGroup } from "./RoleScopeGroup";
import { helperClass, linkButtonClass } from "./roleFormStyles";
import { RoleVisibilityScopes } from "./RoleVisibilityScopes";
import { SCOPED_SWITCH_KEYS, VISIBILITY_SCOPES, scopeLevel } from "../constants/visibilityScopes";

const subTabClass = (selected: boolean) =>
  `cursor-pointer rounded-[10px] px-3 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-primary ${
    selected ? "bg-primary/10 font-semibold text-primary" : "font-medium text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800"
  }`;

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
  // A record type with its None / Own / All dropdown counts once.
  const singleVisibilityItems = visibilityItems.filter((o) => !SCOPED_SWITCH_KEYS.has(o.key));
  const visibilityCount = VISIBILITY_SCOPES.length + singleVisibilityItems.length;
  const visibilityGrantedCount =
    VISIBILITY_SCOPES.filter((s) => scopeLevel(roleForm, s.module) !== "none").length +
    singleVisibilityItems.filter((o) => roleForm[o.key]).length;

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
      items: actionItems.filter((i) => i.key.startsWith("hiring_requests_")),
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
          i.key !== "attendance_early_reason"
      ),
    },
  ];

  const visibilityGroups: ScopeGroup[] = [
    {
      title: "Payroll & Compensation Visibility",
      icon: "ri-money-dollar-circle-line",
      items: singleVisibilityItems.filter((i) => i.key.startsWith("payroll_")),
    },
    {
      title: "Self-Service & Other Overrides",
      icon: "ri-user-shared-line",
      items: singleVisibilityItems.filter((i) => !i.key.startsWith("payroll_")),
    },
  ];

  const currentGroups = activeSubTab === "action" ? actionGroups : visibilityGroups;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2 dark:border-border">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={activeSubTab === "action"}
            onClick={() => setActiveSubTab("action")}
            className={subTabClass(activeSubTab === "action")}
          >{$ui("Approval Authority (")}{actionGrantedCount}/{actionItems.length})
          </button>

          <button
            type="button"
            aria-pressed={activeSubTab === "visibility"}
            onClick={() => setActiveSubTab("visibility")}
            className={subTabClass(activeSubTab === "visibility")}
          >{$ui("Visibility Overrides (")}{visibilityGrantedCount}/{visibilityCount})
          </button>
        </div>

        <div className="flex items-center gap-3">
          <button type="button" onClick={() => toggleAllInSubTab(true)} className={linkButtonClass}>{$ui("Select All")}</button>
          <button type="button" onClick={() => toggleAllInSubTab(false)} className={linkButtonClass}>{$ui("Clear")}</button>
        </div>
      </div>

      <p className={helperClass}>{$ui("Default comes from the base role. Customized differs from it.")}</p>

      <div className="space-y-5">
        {activeSubTab === "visibility" && <RoleVisibilityScopes roleForm={roleForm} setRoleForm={setRoleForm} />}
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
