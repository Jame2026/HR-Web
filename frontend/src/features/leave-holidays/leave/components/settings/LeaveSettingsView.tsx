import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import React, { useState } from "react";
import { type LeaveTypeSetting } from "../../services/leaveSettingsService";
import { LeaveEntitlementRulesTabContent } from "./LeaveEntitlementRulesTabContent";
import { LeaveApprovalFlowTabContent } from "./approval-flow/LeaveApprovalFlowTabContent";
import { LeaveHrReviewerSetting } from "./LeaveHrReviewerSetting";
import { LeaveTypeTabContent } from "./LeaveTypeTabContent";
import { LeavePlaceholderRuleTab } from "./LeavePlaceholderRuleTab";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";

interface LeaveSettingsViewProps {
  leaveTypes: LeaveTypeSetting[];
  loading: boolean;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  canModify?: boolean;
  employees?: Array<{ id: string; nationality?: string | null; first_name?: string; last_name?: string; role?: string; department?: string; full_name?: string; contract_type?: string | null; employee_code?: string | null }>;
  availableLeaveCodes?: string[];
  onCreateNew: () => void;
  onEdit: (type: LeaveTypeSetting) => void;
  onDelete: (id: string, name: string) => void;
  onToggleActive: (type: LeaveTypeSetting) => void;
  onBack: () => void;
}

type LeaveSystemTab =
  | "leave_type"
  | "entitlement_rule"
  | "blackout_date"
  | "compensatory_rule"
  | "leave_hourly"
  | "approval_flow"
  | "settings";

const VALID_SETTINGS_TABS = new Set<LeaveSystemTab>([
  "leave_type",
  "entitlement_rule",
  "blackout_date",
  "compensatory_rule",
  "leave_hourly",
  "approval_flow",
  "settings",
]);

const LEAVE_SETTINGS_TABS: { id: LeaveSystemTab; label: string }[] = [
  { id: "leave_type", label: "Leave Type" },
  { id: "entitlement_rule", label: "Leave Entitlement Rule" },
  { id: "blackout_date", label: "Blackout Date Rule" },
  { id: "compensatory_rule", label: "Compensatory Rule" },
  { id: "leave_hourly", label: "Leave Hourly Rule" },
  { id: "approval_flow", label: "Approval Flow" },
  { id: "settings", label: "Settings" },
];

function getInitialSettingsTab(): LeaveSystemTab {
  try {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab")?.replaceAll("-", "_") as LeaveSystemTab;
    if (tabParam && VALID_SETTINGS_TABS.has(tabParam)) {
      return tabParam;
    }
    const hash = window.location.hash?.replace(/^#/, "").replaceAll("-", "_") as LeaveSystemTab;
    if (hash && VALID_SETTINGS_TABS.has(hash)) {
      return hash;
    }
  } catch {
    // fallback
  }
  return "leave_type";
}

export const LeaveSettingsView: React.FC<LeaveSettingsViewProps> = ({
  leaveTypes,
  loading,
  searchQuery,
  setSearchQuery,
  canModify = false,
  employees = [],
  availableLeaveCodes,
  onCreateNew,
  onEdit,
  onDelete,
  onToggleActive,
  onBack,
}) => {
  const $ui = useAppUiText();
  const [activeTab, setActiveTab] = useState<LeaveSystemTab>(getInitialSettingsTab);

  const handleSelectTab = (tab: LeaveSystemTab) => {
    setActiveTab(tab);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", tab);
      window.history.replaceState({}, "", url.toString());
    } catch {
      // ignore
    }
  };

  React.useEffect(() => {
    try {
      const url = new URL(window.location.href);
      if (!url.searchParams.get("tab")) {
        url.searchParams.set("tab", activeTab);
        window.history.replaceState({}, "", url.toString());
      }
    } catch {
      // ignore
    }
  }, [activeTab]);

  React.useEffect(() => {
    const handlePopState = () => {
      setActiveTab(getInitialSettingsTab());
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  return (
    <div className="w-full space-y-5 font-sans pb-12">
      {/* Page Title & Back Button */}
      <div className="flex items-center justify-between pb-3 border-b border-border">
        <h1 className="text-xl sm:text-2xl font-normal text-foreground tracking-tight">{$ui("Leave Setting")}</h1>

        <Button
          type="button"
          variant="outline"
          onClick={onBack}
        >
          <AppIcon className="ri-arrow-left-line size-4" />
          <span>{$ui("Back")}</span>
        </Button>
      </div>

      {/* System Tabs */}
      <div className="w-full border-b border-border flex items-center gap-6 sm:gap-8 overflow-x-auto text-sm sm:text-base font-normal">
        {LEAVE_SETTINGS_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => handleSelectTab(tab.id)}
            className={`pb-2.5 pt-0.5 whitespace-nowrap transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 rounded-sm ${
              activeTab === tab.id
                ? "text-foreground font-bold"
                : "text-muted-foreground hover:text-foreground font-medium"
            }`}
          >
            {$ui(tab.label)}
          </button>
        ))}
      </div>

      {/* TAB 1: LEAVE TYPE */}
      {activeTab === "leave_type" && (
        <LeaveTypeTabContent
          leaveTypes={leaveTypes}
          loading={loading}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          canModify={canModify}
          onCreateNew={onCreateNew}
          onEdit={onEdit}
          onDelete={onDelete}
          onToggleActive={onToggleActive}
        />
      )}

      {/* TAB 2: LEAVE ENTITLEMENT RULE */}
      {activeTab === "entitlement_rule" && (
        <div className="space-y-4">
          <LeaveEntitlementRulesTabContent
            canModify={canModify}
            employees={employees}
            availableLeaveCodes={availableLeaveCodes}
          />
        </div>
      )}

      {/* TAB 3: BLACKOUT DATE RULE */}
      {activeTab === "blackout_date" && (
        <LeavePlaceholderRuleTab
          canModify={canModify}
          addLabel={$ui("Add Blackout Date Rule")}
          onAdd={() => alert(appUiText("Add Blackout Date Rule feature"))}
          columns={[
            { label: $ui("No."), align: "center", className: "w-12" },
            { label: $ui("Rule Name") },
            { label: $ui("Date Range") },
            { label: $ui("Restricted Leave Types") },
            { label: $ui("Applies To") },
            { label: $ui("Exception Authority") },
            { label: $ui("Status"), align: "center", className: "w-24" },
          ]}
        />
      )}

      {/* TAB 4: COMPENSATORY RULE */}
      {activeTab === "compensatory_rule" && (
        <LeavePlaceholderRuleTab
          canModify={canModify}
          addLabel={$ui("Add Compensatory Rule")}
          onAdd={() => alert(appUiText("Add Compensatory Rule feature"))}
          columns={[
            { label: $ui("No."), align: "center", className: "w-12" },
            { label: $ui("Rule Name") },
            { label: $ui("Source Event") },
            { label: $ui("Credit Ratio") },
            { label: $ui("Validity Period") },
            { label: $ui("Max Cap") },
            { label: $ui("Status"), align: "center", className: "w-24" },
          ]}
        />
      )}

      {/* TAB 5: LEAVE HOURLY RULE */}
      {activeTab === "leave_hourly" && (
        <LeavePlaceholderRuleTab
          canModify={canModify}
          addLabel={$ui("Add Leave Hourly Rule")}
          onAdd={() => alert(appUiText("Add Leave Hourly Rule feature"))}
          columns={[
            { label: $ui("No."), align: "center", className: "w-12" },
            { label: $ui("Rule Name") },
            { label: $ui("Min Slot") },
            { label: $ui("Max Daily Limit") },
            { label: $ui("Deduction Method") },
            { label: $ui("Advance Request") },
            { label: $ui("Status"), align: "center", className: "w-24" },
          ]}
        />
      )}

      {/* TAB 6: APPROVAL FLOW */}
      {activeTab === "approval_flow" && (
        <LeaveApprovalFlowTabContent
          canModify={canModify}
          employees={employees}
        />
      )}

      {/* TAB 7: SETTINGS */}
      {activeTab === "settings" && (
        <div className="space-y-4 font-sans">
          <div className="bg-white rounded-xl border border-border shadow-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center gap-2">
              <i className="ri-settings-4-line text-primary text-sm" />
              <h2 className="text-xs font-bold text-foreground uppercase tracking-wider">
                {$ui("General System Configurations")}
              </h2>
            </div>

            <div className="divide-y divide-border text-xs">
              <LeaveHrReviewerSetting canModify={canModify} employees={employees} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
