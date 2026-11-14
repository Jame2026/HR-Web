import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { BenefitTabKey, ViewMode } from "../types";

interface NavigationTabsProps {
  tab: BenefitTabKey;
  setTab: (tab: BenefitTabKey) => void;
  plansCount: number;
  enrollmentsCount: number;
  providersCount: number;
  nssfCount?: number;
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
}

export const NavigationTabs = memo(function NavigationTabs({
  tab,
  setTab,
  plansCount,
  enrollmentsCount,
  providersCount,
  nssfCount = 0,
  viewMode,
  setViewMode,
}: NavigationTabsProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white rounded-2xl border border-border p-2.5 shadow-2xs mb-6 flex flex-col md:flex-row md:items-center justify-between gap-3">
      <div className="flex items-center gap-1.5 flex-wrap">
        <button
          onClick={() => setTab("plans")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
            tab === "plans"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-foreground hover:text-foreground hover:bg-accent"
          }`}
        >
          <i className="ri-heart-pulse-line text-sm" />
          <span>{$ui("Benefit Plans Catalog")}</span>
          <span
            className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold leading-none ${
              tab === "plans" ? "bg-white/20 text-white" : "bg-muted text-foreground"
            }`}
          >
            {plansCount}
          </span>
        </button>

        <button
          onClick={() => setTab("enrollment")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
            tab === "enrollment"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-foreground hover:text-foreground hover:bg-accent"
          }`}
        >
          <i className="ri-user-star-line text-sm" />
          <span>{$ui("Employee Enrollment Roster")}</span>
          <span
            className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold leading-none ${
              tab === "enrollment" ? "bg-white/20 text-white" : "bg-muted text-foreground"
            }`}
          >
            {enrollmentsCount}
          </span>
        </button>

        <button
          onClick={() => setTab("providers")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
            tab === "providers"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-foreground hover:text-foreground hover:bg-accent"
          }`}
        >
          <i className="ri-building-line text-sm" />
          <span>{$ui("Insurance Providers")}</span>
          <span
            className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold leading-none ${
              tab === "providers" ? "bg-white/20 text-white" : "bg-muted text-foreground"
            }`}
          >
            {providersCount}
          </span>
        </button>

        <button
          onClick={() => setTab("nssf")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
            tab === "nssf"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-foreground hover:text-foreground hover:bg-accent"
          }`}
        >
          <i className="ri-shield-user-line text-sm" />
          <span>{$ui("NSSF Management")}</span>
          <span
            className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold leading-none ${
              tab === "nssf" ? "bg-white/20 text-white" : "bg-muted text-foreground"
            }`}
          >
            {nssfCount}
          </span>
        </button>
      </div>

      {/* View Toggle on Plans */}
      {tab === "plans" && (
        <div className="flex items-center bg-muted p-0.5 rounded-lg border border-border self-start md:self-auto">
          <button
            onClick={() => setViewMode("table")}
            title={$ui("Table View")}
            className={`p-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
              viewMode === "table" ? "bg-white text-primary shadow-xs" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <i className="ri-table-line" />
          </button>
          <button
            onClick={() => setViewMode("cards")}
            title={$ui("Cards View")}
            className={`p-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
              viewMode === "cards" ? "bg-white text-primary shadow-xs" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <i className="ri-layout-grid-fill" />
          </button>
        </div>
      )}
    </div>
  );
});
