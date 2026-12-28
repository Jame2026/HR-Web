import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";

export type OverviewTabKey =
  | "personal"
  | "joining"
  | "payroll"
  | "documents"
  | "education"
  | "experience"
  | "bank"
  | "emergency"
  | "assets"
  | "movement"
  | "complaints"
  | "warning";

export interface TabConfig {
  key: OverviewTabKey;
  label: string;
}

interface EmployeeOverviewTabsProps {
  activeTab: OverviewTabKey;
  onSelectTab: (tab: OverviewTabKey) => void;
  canViewSalary?: boolean;
}

export const EmployeeOverviewTabs: React.FC<EmployeeOverviewTabsProps> = ({
  activeTab,
  onSelectTab,
  canViewSalary = true,
}) => {
  const $ui = useAppUiText();
  const allTabs: TabConfig[] = [
    { key: "personal", label: "Personal" },
    { key: "joining", label: "Employment" },
    { key: "payroll", label: "Salary & comp" },
    { key: "documents", label: "Documents" },
    { key: "education", label: "Education" },
    { key: "experience", label: "Experience" },
    { key: "bank", label: "Bank" },
    { key: "emergency", label: "Emergency" },
    { key: "assets", label: "Assets" },
    { key: "movement", label: "Movements" },
    { key: "complaints", label: "Complaints" },
    { key: "warning", label: "Warnings" },
  ];

  const tabs = canViewSalary ? allTabs : allTabs.filter((t) => t.key !== "payroll");

  return (
    <div className="flex items-center gap-6 border-t border-border overflow-x-auto px-5">
      {tabs.map((tab) => {
        const isActive = activeTab === tab.key;
        return (
          <button
            key={tab.key}
            type="button"
            onClick={() => onSelectTab(tab.key)}
            className={`py-3 border-b-2 text-[13px] whitespace-nowrap transition-colors cursor-pointer relative outline-none focus:outline-none select-none ${
              isActive
                ? "text-primary dark:text-blue-400 font-semibold border-primary dark:border-blue-400"
                : "border-transparent text-muted-foreground hover:text-foreground font-medium"
            }`}
          >
            {$ui(tab.label)}
          </button>
        );
      })}
    </div>
  );
};
