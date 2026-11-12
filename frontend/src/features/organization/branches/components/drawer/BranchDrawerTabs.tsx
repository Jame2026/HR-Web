import { memo } from "react";
import type { BranchDrawerTabsProps } from "./types";

export const BranchDrawerTabs = memo(function BranchDrawerTabs({
  activeTab,
  setActiveTab,
  employeeCount,
}: BranchDrawerTabsProps) {
  return (
    <div className="flex border-b border-gray-100 bg-white sticky top-0 z-10 shrink-0">
      <button
        type="button"
        onClick={() => setActiveTab("profile")}
        className={`flex-1 py-3 text-xs font-semibold text-center border-b-2 transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
          activeTab === "profile"
            ? "border-[#253C7D] text-[#253C7D]"
            : "border-transparent text-gray-500 hover:text-gray-800"
        }`}
      >
        <i className="ri-building-line text-sm" />
        Company Profile
      </button>
      <button
        type="button"
        onClick={() => setActiveTab("operations")}
        className={`flex-1 py-3 text-xs font-semibold text-center border-b-2 transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
          activeTab === "operations"
            ? "border-[#253C7D] text-[#253C7D]"
            : "border-transparent text-gray-500 hover:text-gray-800"
        }`}
      >
        <i className="ri-time-line text-sm" />
        Sites & Policies
      </button>
      <button
        type="button"
        onClick={() => setActiveTab("staff")}
        className={`flex-1 py-3 text-xs font-semibold text-center border-b-2 transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
          activeTab === "staff"
            ? "border-[#253C7D] text-[#253C7D]"
            : "border-transparent text-gray-500 hover:text-gray-800"
        }`}
      >
        <i className="ri-team-line text-sm" />
        Staff ({employeeCount})
      </button>
    </div>
  );
});
