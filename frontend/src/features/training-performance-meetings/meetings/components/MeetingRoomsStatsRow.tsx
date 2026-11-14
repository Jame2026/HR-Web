import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface MeetingRoomsStatsRowProps {
  totalRoomsCount: number;
  todayBookingsCount: number;
  pendingCount: number;
  onFilterFloor: (floor: string) => void;
  onSelectStatusTab: (tab: "all" | "pending" | "my") => void;
  onJumpToToday?: () => void;
  availableFloors?: number[];
  floorCounts?: Map<number, number>;
}

export const MeetingRoomsStatsRow = memo(function MeetingRoomsStatsRow({
  totalRoomsCount,
  todayBookingsCount,
  pendingCount,
  onFilterFloor,
  onSelectStatusTab,
  onJumpToToday,
  availableFloors,
  floorCounts,
}: MeetingRoomsStatsRowProps) {
  const $ui = useAppUiText();
  const distinctFloors = availableFloors || [];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {/* 1. Total Rooms */}
      <div
        onClick={() => onFilterFloor("all")}
        className="bg-white rounded-xl border border-border p-4 shadow-2xs hover:border-primary/30 dark:hover:border-sky-500/30 transition-all cursor-pointer group"
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-muted-foreground">{$ui("Total Rooms")}</span>
          <div className="w-8 h-8 rounded-lg bg-muted text-foreground flex items-center justify-center">
            <i className="ri-door-open-line text-sm" />
          </div>
        </div>
        <p className="text-xl sm:text-2xl font-bold text-foreground mt-2">{totalRoomsCount}</p>
        <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Available facilities")}</p>
      </div>

      {/* 2. Floors Breakdown */}
      <div
        onClick={() => onFilterFloor("all")}
        className="bg-white rounded-xl border border-border p-4 shadow-2xs hover:border-input dark:hover:border-slate-700 transition-all cursor-pointer group"
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-muted-foreground">{$ui("Floors")}</span>
          <div className="flex items-center gap-1 flex-wrap">
            {distinctFloors.map((fl) => {
              const count = floorCounts?.get(fl) || 0;
              return (
                <button
                  key={fl}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onFilterFloor(String(fl));
                  }}
                  className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-muted hover:bg-slate-200 dark:hover:bg-slate-700 text-foreground border border-border cursor-pointer"
                >
                  F{fl}: {count}
                </button>
              );
            })}
          </div>
        </div>
        <p className="text-xl sm:text-2xl font-bold text-foreground mt-2">
          {totalRoomsCount > 0 ? $ui("{{value0}} Floors", { value0: (distinctFloors.length) }) : $ui("0 Floors")}
        </p>
        <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Filter by floor level")}</p>
      </div>

      {/* 3. Today's Reservations */}
      <div
        onClick={() => {
          onJumpToToday?.();
          onSelectStatusTab("all");
        }}
        className="bg-white rounded-xl border border-border p-4 shadow-2xs hover:border-emerald-300/40 dark:hover:border-emerald-500/30 transition-all cursor-pointer group"
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-muted-foreground">{$ui("Today's Bookings")}</span>
          <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <i className="ri-calendar-check-line text-sm" />
          </div>
        </div>
        <p className="text-xl sm:text-2xl font-bold text-foreground mt-2">{todayBookingsCount}</p>
        <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Scheduled meetings")}</p>
      </div>

      {/* 4. Pending Approvals */}
      <div
        onClick={() => onSelectStatusTab("pending")}
        className="bg-white rounded-xl border border-border p-4 shadow-2xs hover:border-amber-300/40 dark:hover:border-amber-500/30 transition-all cursor-pointer group"
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-muted-foreground">{$ui("Pending Reviews")}</span>
          <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <i className="ri-time-line text-sm" />
          </div>
        </div>
        <p className="text-xl sm:text-2xl font-bold text-foreground mt-2">{pendingCount}</p>
        <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Awaiting confirmation")}</p>
      </div>
    </div>
  );
});
