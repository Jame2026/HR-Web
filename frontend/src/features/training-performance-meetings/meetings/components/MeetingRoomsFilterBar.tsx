import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { MeetingRoom } from "../types";
import { formatDateDisplay } from "../roomUtils";

interface MeetingRoomsFilterBarProps {
  selectedDate: string;
  onShiftDate: (days: number) => void;
  onJumpToToday: () => void;
  branchFilter?: string;
  setBranchFilter?: (branchId: string) => void;
  availableBranches?: { id: string; name: string }[];
  filterFloor: string;
  setFilterFloor: (floor: string) => void;
  filterRoomId: string;
  setFilterRoomId: (roomId: string) => void;
  rooms: MeetingRoom[];
  statusTab: "all" | "pending" | "my";
  setStatusTab: (tab: "all" | "pending" | "my") => void;
  pendingCount: number;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  availableFloors?: number[];
}

export const MeetingRoomsFilterBar = memo(function MeetingRoomsFilterBar({
  selectedDate,
  onShiftDate,
  onJumpToToday,
  branchFilter = "all",
  setBranchFilter,
  availableBranches = [],
  filterFloor,
  setFilterFloor,
  filterRoomId,
  setFilterRoomId,
  rooms,
  statusTab,
  setStatusTab,
  pendingCount,
  searchQuery,
  setSearchQuery,
  availableFloors,
}: MeetingRoomsFilterBarProps) {
  const $ui = useAppUiText();
  const distinctFloors = availableFloors || [];
  const hasActiveFilters = filterFloor !== "all" || filterRoomId !== "all" || Boolean(searchQuery);

  return (
    <div className="bg-white rounded-2xl border border-border p-3 sm:p-4 shadow-2xs space-y-3 transition-colors">
      {/* Top Row: Date Navigation on Left & Status Tabs on Right */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Date Stepper Group */}
        <div className="flex items-center gap-2.5">
          <div className="inline-flex items-center bg-muted rounded-xl p-1 border border-border shadow-2xs">
            <button
              type="button"
              onClick={() => onShiftDate(-1)}
              className="w-7 h-7 flex items-center justify-center rounded-lg text-foreground hover:bg-white dark:hover:bg-slate-700 transition-all cursor-pointer active:scale-95"
              title={$ui("Previous Day")}
            >
              <i className="ri-arrow-left-s-line text-sm" />
            </button>
            <button
              type="button"
              onClick={onJumpToToday}
              className="px-3 py-1 text-xs font-bold text-foreground hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-all cursor-pointer active:scale-95"
            >{$ui("Today")}</button>
            <button
              type="button"
              onClick={() => onShiftDate(1)}
              className="w-7 h-7 flex items-center justify-center rounded-lg text-foreground hover:bg-white dark:hover:bg-slate-700 transition-all cursor-pointer active:scale-95"
              title={$ui("Next Day")}
            >
              <i className="ri-arrow-right-s-line text-sm" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-muted border border-border rounded-xl">
            <i className="ri-calendar-line text-xs text-primary dark:text-sky-400" />
            <span className="text-xs font-bold text-foreground tracking-tight">
              {$ui(formatDateDisplay(selectedDate))}
            </span>
          </div>
        </div>

        {/* Status Segmented Tabs */}
        <div className="inline-flex items-center bg-muted p-1 rounded-xl border border-border self-start md:self-auto">
          {(["all", "pending", "my"] as const).map((tab) => {
            const isActive = statusTab === tab;
            const label =
              tab === "all" ? "All Bookings" : tab === "pending" ? "Pending" : "My Bookings";
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusTab(tab)}
                className={`py-1.5 px-3.5 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap select-none active:scale-95 ${
                  isActive
                    ? "bg-white text-primary dark:text-sky-300 shadow-2xs"
                    : "text-foreground hover:text-foreground dark:hover:text-white"
                }`}
              >
                <span>{$ui(label)}</span>
                {tab === "pending" && pendingCount > 0 && (
                  <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded-full bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 border border-amber-300/60 dark:border-amber-700/60">
                    {pendingCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Row: Search & Filters Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1 border-t border-border">
        {/* Search Bar */}
        <div className="relative flex-1 min-w-[200px]">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={$ui("Search bookings, rooms, or hosts...")}
            className="w-full pl-8 pr-8 py-2 h-9 bg-muted border border-border rounded-xl text-xs text-foreground placeholder:text-muted-foreground focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary dark:focus:border-sky-400 font-medium transition-all shadow-2xs"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground dark:hover:text-slate-200 cursor-pointer"
            >
              <i className="ri-close-circle-fill text-xs" />
            </button>
          )}
        </div>

        {/* Dropdown Filters */}
        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
          {/* Floor Select */}
          <div className="relative min-w-[125px]">
            <select
              value={filterFloor}
              onChange={(e) => setFilterFloor(e.target.value)}
              className="w-full appearance-none pl-3 pr-7 py-2 h-9 bg-muted border border-border rounded-xl text-xs text-foreground font-semibold focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary dark:focus:border-sky-400 cursor-pointer shadow-2xs truncate"
            >
              <option value="all">{$ui("All Floors")}</option>
              {distinctFloors.map((fl) => (
                <option key={fl} value={String(fl)}>{$ui("Floor")}{fl}
                </option>
              ))}
            </select>
            <i className="ri-arrow-down-s-line absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-xs pointer-events-none" />
          </div>

          {/* Room Select */}
          <div className="relative min-w-[140px]">
            <select
              value={filterRoomId}
              onChange={(e) => setFilterRoomId(e.target.value)}
              className="w-full appearance-none pl-3 pr-7 py-2 h-9 bg-muted border border-border rounded-xl text-xs text-foreground font-semibold focus:outline-none focus:ring-2 focus:ring-primary/15 focus:border-primary dark:focus:border-sky-400 cursor-pointer shadow-2xs truncate"
            >
              <option value="all">{$ui("All Rooms")}</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} (F{r.floor})
                </option>
              ))}
            </select>
            <i className="ri-arrow-down-s-line absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-xs pointer-events-none" />
          </div>

          {/* Multi-Branch Select */}
          {availableBranches && availableBranches.length > 1 && setBranchFilter && (
            <div className="relative min-w-[140px]">
              <select
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
                className="w-full appearance-none pl-3 pr-7 py-2 h-9 bg-blue-50/80 dark:bg-sky-950/60 border border-blue-200 dark:border-sky-800/60 rounded-xl text-xs text-primary dark:text-sky-300 font-semibold focus:outline-none focus:border-primary cursor-pointer shadow-2xs"
              >
                <option value="all">{$ui("All Branches (")}{availableBranches.length})</option>
                {availableBranches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <i className="ri-arrow-down-s-line absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-xs pointer-events-none" />
            </div>
          )}

          {/* Reset Filters Quick Button */}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setFilterFloor("all");
                setFilterRoomId("all");
                setSearchQuery("");
              }}
              className="h-9 px-2.5 rounded-xl bg-muted hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-foreground text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer active:scale-95 shrink-0"
              title={$ui("Reset Filters")}
            >
              <i className="ri-refresh-line text-xs" />
              <span className="hidden lg:inline">{$ui("Reset")}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
});
