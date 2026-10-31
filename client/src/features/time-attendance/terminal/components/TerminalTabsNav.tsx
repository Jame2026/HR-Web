import React from "react";
import { Link } from "react-router-dom";
import type { TerminalTab } from "../types";
import { usePermissions } from "@/hooks/usePermissions";

interface TerminalTabsNavProps {
  activeTab: TerminalTab;
  deviceCount: number;
  locationCount: number;
  employeeCount: number;
}

interface TabDef {
  id: TerminalTab;
  label: string;
  icon: string;
  module: string;
  count?: number;
}

export function TerminalTabsNav({
  activeTab,
  deviceCount,
  locationCount,
  employeeCount,
}: TerminalTabsNavProps) {
  const { can } = usePermissions();

  const allTabs: TabDef[] = [
    {
      id: "devices",
      label: "Devices",
      icon: "ri-device-line",
      module: "terminal-devices",
      count: deviceCount,
    },
    {
      id: "clock-locations",
      label: "Clock Locations",
      icon: "ri-map-pin-2-line",
      module: "terminal-clock-locations",
      count: locationCount,
    },
    {
      id: "employee-on-devices",
      label: "Employee On Devices",
      icon: "ri-user-shared-line",
      module: "terminal-employee-on-devices",
      count: employeeCount,
    },
    {
      id: "device-identifications",
      label: "Device Identifications",
      icon: "ri-smartphone-line",
      module: "terminal-device-identifications",
    },
    {
      id: "device-migration",
      label: "Device Migration",
      icon: "ri-arrow-left-right-line",
      module: "terminal-device-migration",
    },
  ];

  const visibleTabs = allTabs.filter((tab) => can(tab.module) || can("terminal"));

  return (
    <div className="bg-white dark:bg-slate-900 border border-gray-200/80 dark:border-slate-800 rounded-xl px-2 sm:px-3 shadow-2xs">
      <nav className="flex space-x-1 sm:space-x-2 overflow-x-auto no-scrollbar py-1.5" aria-label="Terminal Tabs">
        {visibleTabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <Link
              key={tab.id}
              to={`/terminal/${tab.id}`}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-[13px] font-medium rounded-lg transition-all duration-150 whitespace-nowrap select-none ${
                isActive
                  ? "bg-[#1976D2]/10 dark:bg-[#29ABE2]/15 text-[#1976D2] dark:text-[#29ABE2] font-semibold"
                  : "text-gray-600 dark:text-slate-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-slate-800"
              }`}
            >
              <i className={`${tab.icon} text-base shrink-0 ${isActive ? "text-[#1976D2] dark:text-[#29ABE2]" : "text-gray-400"}`} />
              <span>{tab.label}</span>
              {typeof tab.count === "number" && (
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                    isActive
                      ? "bg-[#1976D2] text-white dark:bg-[#29ABE2] dark:text-slate-950"
                      : "bg-gray-100 dark:bg-slate-800 text-gray-500 dark:text-slate-400"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
