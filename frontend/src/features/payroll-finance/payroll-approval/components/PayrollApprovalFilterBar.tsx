import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { DEPARTMENTS } from "../constants";

interface PayrollApprovalFilterBarProps {
  tab: "pending" | "approved" | "history" | "itemized" | "create";
  setTab: (tab: "pending" | "approved" | "history" | "itemized" | "create") => void;
  pendingCount: number;
  approvedCount: number;
  historyCount: number;
  itemizedCount: number;
  canManage: boolean;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  periodFilter: string;
  setPeriodFilter: (p: string) => void;
  deptFilter: string;
  setDeptFilter: (d: string) => void;
  periods: string[];
}

export const PayrollApprovalFilterBar = memo(function PayrollApprovalFilterBar({
  tab,
  setTab,
  pendingCount,
  approvedCount,
  historyCount,
  itemizedCount,
  canManage,
  searchQuery,
  setSearchQuery,
  periodFilter,
  setPeriodFilter,
  deptFilter,
  setDeptFilter,
  periods,
}: PayrollApprovalFilterBarProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white rounded-2xl border border-border p-3.5 shadow-2xs mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center bg-muted p-1 rounded-xl border border-border">
          <button
            onClick={() => setTab("pending")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              tab === "pending" ? "bg-white text-primary shadow-xs" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <i className="ri-time-line text-sm" />
            <span>{$ui("Pending Authorization")}</span>
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold leading-none ${
                tab === "pending" ? "bg-primary/10 text-primary" : "bg-muted text-foreground"
              }`}
            >
              {pendingCount}
            </span>
          </button>

          <button
            onClick={() => setTab("approved")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              tab === "approved" ? "bg-white text-primary shadow-xs" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <i className="ri-checkbox-circle-line text-sm text-emerald-600" />
            <span>{$ui("Ready for Disbursement")}</span>
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold leading-none ${
                tab === "approved" ? "bg-emerald-100 text-emerald-700" : "bg-muted text-foreground"
              }`}
            >
              {approvedCount}
            </span>
          </button>

          <button
            onClick={() => setTab("history")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              tab === "history" ? "bg-white text-primary shadow-xs" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <i className="ri-history-line text-sm" />
            <span>{$ui("Approval History")}</span>
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold leading-none ${
                tab === "history" ? "bg-primary/10 text-primary" : "bg-muted text-foreground"
              }`}
            >
              {historyCount}
            </span>
          </button>

          <button
            onClick={() => setTab("itemized")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              tab === "itemized" ? "bg-white text-primary shadow-xs" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <i className="ri-list-check-2 text-sm text-primary" />
            <span>{$ui("Itemized Records")}</span>
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold leading-none ${
                tab === "itemized" ? "bg-primary/15 text-primary" : "bg-muted text-foreground"
              }`}
            >
              {itemizedCount}
            </span>
          </button>

          {canManage && (
            <button
              onClick={() => setTab("create")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                tab === "create" ? "bg-white text-primary shadow-xs" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <i className="ri-add-line text-sm" />
              <span>{$ui("Create Run")}</span>
            </button>
          )}
        </div>
      </div>

      {/* Filters: Search, Period & Department */}
      {tab !== "create" && (
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Live Search */}
          <div className="relative w-full sm:w-52">
            <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={$ui("Search runs or records...")}
              className="w-full pl-8 pr-7 py-1.5 bg-muted border border-border rounded-xl text-xs text-foreground focus:bg-white focus:outline-none focus:border-primary font-medium"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <i className="ri-close-circle-fill text-xs" />
              </button>
            )}
          </div>

          {/* Period Filter */}
          <select
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value)}
            className="px-2.5 py-1.5 bg-muted border border-border rounded-xl text-xs text-foreground font-bold focus:outline-none focus:border-primary cursor-pointer"
          >
            <option value="all">{$ui("All Periods")}</option>
            {periods
              .filter((p) => p !== "all")
              .map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
          </select>

          {/* Department Filter */}
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="px-2.5 py-1.5 bg-muted border border-border rounded-xl text-xs text-foreground font-bold focus:outline-none focus:border-primary cursor-pointer"
          >
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d === "All Departments" ? "all" : d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
});
