import { uiText as arrayUiText } from "@/i18n/ui-text";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { UnityApp } from "../types";
import AppCard from "./AppCard";
import { categoryColors } from "../constants";

interface UnityAppDirectoryProps {
  searchTerm: string;
  setSearchTerm: (v: string) => void;
  statusFilter: string;
  setStatusFilter: (v: string) => void;
  categoryFilter: string;
  setCategoryFilter: (v: string) => void;
  categories: string[];
  filteredApps: UnityApp[];
  getAccessCount: (appId: number) => number;
  getUsageCount: (appId: number) => number;
  getTodayMinutes: (appId: number) => number;
  onSelectApp: (app: UnityApp) => void;
}

export const UnityAppDirectory = memo(function UnityAppDirectory({
  searchTerm,
  setSearchTerm,
  statusFilter,
  setStatusFilter,
  categoryFilter,
  setCategoryFilter,
  categories,
  filteredApps,
  getAccessCount,
  getUsageCount,
  getTodayMinutes,
  onSelectApp,
}: UnityAppDirectoryProps) {
  const $ui = useAppUiText();
  return (
    <>
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1 max-w-xs">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm" />
          <input
            type="text"
            placeholder={$ui("Search apps...")}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 bg-muted border border-border rounded-xl text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {["all", "active", "maintenance"].map((s) => (
            <button
              key={arrayUiText(s)}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-2 rounded-xl text-[12px] font-semibold capitalize transition-colors whitespace-nowrap ${
                statusFilter === s ? "bg-primary text-primary-foreground" : "bg-muted text-foreground hover:bg-accent"
              }`}
            >
              {s === "all" ? $ui("All Status") : s}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-6">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategoryFilter(cat)}
            className={`px-3 py-1.5 rounded-full text-[11px] font-semibold transition-colors whitespace-nowrap ${
              categoryFilter === cat
                ? "bg-primary text-primary-foreground"
                : `${categoryColors[cat] || "bg-muted text-foreground"} hover:opacity-80`
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filteredApps.map((app) => (
          <AppCard
            key={app.id}
            app={app}
            accessCount={getAccessCount(app.id)}
            usageCount={getUsageCount(app.id)}
            todayMinutes={getTodayMinutes(app.id)}
            onClick={() => onSelectApp(app)}
            onGrantAccess={() => onSelectApp(app)}
          />
        ))}
        {filteredApps.length === 0 && (
          <div className="col-span-4 py-16 text-center">
            <i className="ri-apps-line text-4xl text-gray-300 block mb-2" />
            <p className="text-[14px] text-muted-foreground">{$ui("No apps found matching your filters")}</p>
          </div>
        )}
      </div>
    </>
  );
});
