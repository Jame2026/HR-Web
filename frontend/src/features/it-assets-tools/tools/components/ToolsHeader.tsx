import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { ToolsTab, Tool, ToolAssignment, ToolUsage } from "../types";
import { ToolsExportMenu } from "./ToolsExportMenu";

interface ToolsHeaderProps {
  tab: ToolsTab;
  setTab: (t: ToolsTab) => void;
  activeTools: number;
  totalAssignments: number;
  totalUsages: number;
  avgUsagePerTool: number;
  tools?: Tool[];
  assignments?: ToolAssignment[];
  usages?: ToolUsage[];
}

export const ToolsHeader = memo(function ToolsHeader({
  tab,
  setTab,
  activeTools,
  totalAssignments,
  totalUsages,
  avgUsagePerTool,
  tools = [],
  assignments = [],
  usages = [],
}: ToolsHeaderProps) {
  const $ui = useAppUiText();
  return (
    <div className="mb-6 space-y-5">
      {/* Title, Subtitle & Export Menu */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{$ui("Tools & Workspace Integrations")}</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{$ui("Provision, audit, and manage role-based permissions for internal workforce tools")}</p>
        </div>

        {/* 3-Format Export Dropdown */}
        <div className="flex items-center gap-2.5">
          <ToolsExportMenu
            tab={tab}
            tools={tools}
            assignments={assignments}
            usages={usages}
          />
        </div>
      </div>

      {/* KPI Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-border shadow-2xs">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{$ui("Active Tools")}</p>
          <p className="text-2xl font-bold text-foreground mt-1">{activeTools}</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-border shadow-2xs">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{$ui("Active Assignments")}</p>
          <p className="text-2xl font-bold text-foreground mt-1">{totalAssignments}</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-border shadow-2xs">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{$ui("Total Invocations")}</p>
          <p className="text-2xl font-bold text-foreground mt-1">{totalUsages}</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-border shadow-2xs">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{$ui("Avg Usage / Tool")}</p>
          <p className="text-2xl font-bold text-foreground mt-1">{avgUsagePerTool}</p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1 border-b border-border">
        {[
          { id: "tools" as const, label: "Tools Catalog", icon: "ri-apps-2-line" },
          { id: "access" as const, label: "Access Permissions Matrix", icon: "ri-shield-user-line" },
          { id: "activity" as const, label: "Live Activity Audit", icon: "ri-history-line" },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
              tab === t.id
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground hover:border-input"
            }`}
          >
            <i className={t.icon} />
            {$ui(t.label)}
          </button>
        ))}
      </div>
    </div>
  );
});
