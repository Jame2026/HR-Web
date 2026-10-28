import { memo } from "react";
import { usePermissions } from "@/hooks/usePermissions";

interface Props {
  activeMainTab: "attendance" | "attendance-schedule" | "schedule-templates" | "shifts" | "working-hours";
  setActiveMainTab: (tab: "attendance" | "attendance-schedule" | "schedule-templates" | "shifts" | "working-hours") => void;
}

export const AttendanceMainTabs = memo(function AttendanceMainTabs({
  activeMainTab,
  setActiveMainTab,
}: Props) {
  const { can, isSuperAdmin } = usePermissions();

  const allTabs: Array<{
    id: "attendance" | "attendance-schedule" | "schedule-templates" | "shifts" | "working-hours";
    label: string;
    icon: string;
    module: string;
  }> = [
    { id: "attendance", label: "Attendance Logs", icon: "ri-fingerprint-line", module: "attendance" },
    { id: "attendance-schedule", label: "Monthly Attendance & Schedule", icon: "ri-calendar-todo-line", module: "shifts" },
    { id: "schedule-templates", label: "Schedule Templates", icon: "ri-calendar-schedule-line", module: "shifts" },
    { id: "shifts", label: "Shifts", icon: "ri-time-line", module: "shifts" },
    { id: "working-hours", label: "Working Hours", icon: "ri-time-zone-line", module: "shifts" },
  ];

  const tabs = allTabs.filter((t) => isSuperAdmin || can(t.module));

  return (
    <div className="inline-flex bg-gray-100 dark:bg-slate-800 p-1 rounded-xl border border-gray-200/80 dark:border-slate-700 overflow-x-auto max-w-full">
      {tabs.map((tab) => {
        const isActive = activeMainTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveMainTab(tab.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0 ${
              isActive
                ? "bg-[#253C7D] text-white shadow-xs"
                : "text-gray-600 dark:text-slate-300 hover:text-gray-900 dark:hover:text-white"
            }`}
          >
            <i className={`${tab.icon} text-xs`} />
            {tab.label}
          </button>
        );
      })}
    </div>
  );
});
