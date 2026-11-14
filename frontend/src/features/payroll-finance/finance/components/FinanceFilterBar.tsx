import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Branch, DatePreset, ViewMode } from "../types";
import { CATEGORIES } from "../constants";
import { FinanceDateRangeInputs } from "./FinanceDateRangeInputs";

interface FinanceFilterBarProps {
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  categoryFilter: string;
  setCategoryFilter: (cat: string) => void;
  statusFilter: string;
  setStatusFilter: (status: string) => void;
  branchFilter: string;
  setBranchFilter: (branch: string) => void;
  datePreset: DatePreset;
  setDatePreset: (preset: DatePreset) => void;
  fromDate: string;
  setFromDate: (date: string) => void;
  toDate: string;
  setToDate: (date: string) => void;
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
  branches: Branch[];
  onResetPage: () => void;
}

export const FinanceFilterBar = memo(function FinanceFilterBar({
  searchQuery,
  setSearchQuery,
  categoryFilter,
  setCategoryFilter,
  statusFilter,
  setStatusFilter,
  branchFilter,
  setBranchFilter,
  datePreset,
  setDatePreset,
  fromDate,
  setFromDate,
  toDate,
  setToDate,
  viewMode,
  setViewMode,
  branches,
  onResetPage,
}: FinanceFilterBarProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white rounded-2xl border border-border p-3.5 shadow-2xs mb-6 flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
      {/* Search Input */}
      <div className="relative w-full sm:w-60">
        <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            onResetPage();
          }}
          placeholder={$ui("Search category, desc, user...")}
          className="w-full pl-8 pr-7 py-1.5 bg-muted border border-border rounded-xl text-xs text-foreground focus:bg-white focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-all font-medium"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              onResetPage();
            }}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <i className="ri-close-circle-fill text-xs" />
          </button>
        )}
      </div>

      {/* Filter Dropdowns */}
      <div className="flex items-center gap-2 flex-wrap">
        <select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            onResetPage();
          }}
          className="px-2.5 py-1.5 bg-muted border border-border rounded-xl text-xs text-foreground focus:outline-none focus:border-primary cursor-pointer font-bold max-w-[140px] truncate"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            onResetPage();
          }}
          className="px-2.5 py-1.5 bg-muted border border-border rounded-xl text-xs text-foreground focus:outline-none focus:border-primary cursor-pointer font-medium"
        >
          <option value="all">{$ui("All Statuses")}</option>
          <option value="pending">{$ui("Pending")}</option>
          <option value="approved">{$ui("Approved")}</option>
          <option value="paid">{$ui("Paid")}</option>
          <option value="rejected">{$ui("Rejected")}</option>
        </select>

        {branches.length > 0 && (
          <select
            value={branchFilter}
            onChange={(e) => {
              setBranchFilter(e.target.value);
              onResetPage();
            }}
            className="px-2.5 py-1.5 bg-muted border border-border rounded-xl text-xs text-foreground focus:outline-none focus:border-primary cursor-pointer max-w-[130px] truncate font-medium"
          >
            <option value="all">{$ui("All Branches")}</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        )}

        <select
          value={datePreset}
          onChange={(e) => {
            setDatePreset(e.target.value as DatePreset);
            onResetPage();
          }}
          className="px-2.5 py-1.5 bg-muted border border-border rounded-xl text-xs text-foreground focus:outline-none focus:border-primary cursor-pointer font-bold"
        >
          <option value="all">{$ui("📅 All Dates")}</option>
          <option value="this_month">{$ui("This Month")}</option>
          <option value="last_month">{$ui("Last Month")}</option>
          <option value="this_quarter">{$ui("This Quarter")}</option>
          <option value="this_year">{$ui("This Year")}</option>
          <option value="last_year">{$ui("Last Year")}</option>
          <option value="custom">{$ui("Custom Range...")}</option>
        </select>

        <FinanceDateRangeInputs
          datePreset={datePreset}
          fromDate={fromDate}
          setFromDate={setFromDate}
          toDate={toDate}
          setToDate={setToDate}
          onResetPage={onResetPage}
        />

        {/* View Mode Toggle */}
        <div className="flex items-center bg-muted p-0.5 rounded-lg border border-border ml-1">
          <button
            type="button"
            onClick={() => setViewMode("table")}
            title={$ui("Table View")}
            className={`p-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
              viewMode === "table" ? "bg-white text-primary shadow-xs" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <i className="ri-table-line" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode("cards")}
            title={$ui("Cards View")}
            className={`p-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
              viewMode === "cards" ? "bg-white text-primary shadow-xs" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <i className="ri-layout-grid-fill" />
          </button>
        </div>
      </div>
    </div>
  );
});
