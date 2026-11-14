import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { OVERTIME_TYPES } from "../../types/overtimeTypes";
import { OvertimeActionDropdown } from "./OvertimeActionDropdown";

interface OvertimeFilterBarProps {
  searchQuery: string;
  setSearchQuery: (v: string) => void;
  filterType: string;
  setFilterType: (v: string) => void;
  filterStatus: string;
  setFilterStatus: (v: string) => void;
  recordsCount: number;
  onExport: () => void;
  onOpenCreate: () => void;
  onCreateNew?: () => void;
  onCreateRequest?: () => void;
  onCreateRequestFor?: () => void;
  onOpenSettings?: () => void;
  canManage?: boolean;
  canManageSettings?: boolean;
}

export const OvertimeFilterBar = memo(function OvertimeFilterBar({
  searchQuery,
  setSearchQuery,
  filterType,
  setFilterType,
  filterStatus,
  setFilterStatus,
  recordsCount,
  onExport,
  onOpenCreate,
  onCreateNew,
  onCreateRequest,
  onCreateRequestFor,
  onOpenSettings,
  canManage = true,
  canManageSettings = false,
}: OvertimeFilterBarProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white rounded-2xl border border-border p-3.5 shadow-2xs mb-6 flex flex-col md:flex-row md:items-center justify-between gap-3.5">
      {/* Header Count & Overtimes Dropdown button */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center gap-2 px-3 py-1.5 bg-primary/10 dark:bg-sky-950/50 text-primary dark:text-sky-300 rounded-xl font-bold text-xs border border-transparent dark:border-sky-800/40">
          <i className="ri-time-line text-sm" />
          <span>{$ui("Overtime Logs")}</span>
          <span className="bg-primary dark:bg-sky-500 text-primary-foreground dark:text-slate-950 text-[10px] px-1.5 py-0.5 rounded-full font-extrabold leading-none">
            {recordsCount}
          </span>
        </div>

        <OvertimeActionDropdown
          onCreateNew={onCreateNew || onOpenCreate}
          onCreateRequest={onCreateRequest || onOpenCreate}
          onCreateRequestFor={onCreateRequestFor || onOpenCreate}
          onOpenSettings={onOpenSettings || (() => {})}
          canManage={canManage}
          canManageSettings={canManageSettings}
        />
      </div>

      {/* Filters: Search, Type, Status, Export */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative w-full sm:w-48">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={$ui("Search employee, reason...")}
            className="w-full pl-8 pr-3 py-1.5 bg-muted border border-border rounded-xl text-xs text-foreground placeholder-gray-400 focus:bg-white focus:outline-none focus:border-primary font-medium"
          />
        </div>

        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="px-2.5 py-1.5 bg-muted border border-border rounded-xl text-xs text-foreground focus:outline-none focus:border-primary cursor-pointer font-medium"
        >
          <option value="all">{$ui("All Types")}</option>
          {OVERTIME_TYPES.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>

        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="px-2.5 py-1.5 bg-muted border border-border rounded-xl text-xs text-foreground focus:outline-none focus:border-primary cursor-pointer font-medium"
        >
          <option value="all">{$ui("All Statuses")}</option>
          <option value="pending">{$ui("Pending")}</option>
          <option value="approved">{$ui("Approved")}</option>
          <option value="rejected">{$ui("Rejected")}</option>
        </select>

        <button
          type="button"
          onClick={onExport}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-accent border border-border rounded-xl text-xs font-bold text-foreground shadow-2xs transition-all cursor-pointer"
          title={$ui("Export to CSV")}
        >
          <i className="ri-download-2-line text-xs text-primary dark:text-sky-400" />
          <span>{$ui("Export")}</span>
        </button>
      </div>
    </div>
  );
});
