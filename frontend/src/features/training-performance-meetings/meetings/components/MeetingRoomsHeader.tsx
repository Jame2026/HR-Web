import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Booking, MeetingRoom } from "../types";
import { MeetingRoomsExportMenu } from "./MeetingRoomsExportMenu";
import type { MeetingView } from "../hooks/useMeetingRoomsParams";

const VIEWS: { id: MeetingView; label: string; icon: string }[] = [
  { id: "day", label: "Day", icon: "ri-time-line" },
  { id: "month", label: "Month", icon: "ri-calendar-2-line" },
  { id: "rooms", label: "Find a room", icon: "ri-layout-grid-line" },
];

interface MeetingRoomsHeaderProps {
  view: MeetingView;
  onView: (view: MeetingView) => void;
  bookings: Booking[];
  rooms: MeetingRoom[];
  selectedDate?: string;
  onOpenBookModal: () => void;
  onCreateRoom?: () => void;
  /** Nothing to book or browse yet (no rooms, or they failed to load). */
  hideControls?: boolean;
}

export const MeetingRoomsHeader = memo(function MeetingRoomsHeader({
  view,
  onView,
  bookings,
  rooms,
  selectedDate,
  onOpenBookModal,
  onCreateRoom,
  hideControls,
}: MeetingRoomsHeaderProps) {
  const $ui = useAppUiText();
  return (
    <div className="w-full bg-white p-4 sm:p-6 rounded-2xl border border-border shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 sm:gap-4 transition-colors">
      {/* Left Title */}
      <div className="space-y-1 max-w-2xl">
        <div className="flex items-center gap-1.5 text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
          <span>{$ui("Facilities")}</span>
          <span className="text-slate-300 dark:text-foreground">/</span>
          <span className="text-primary dark:text-sky-400 font-extrabold">{$ui("Meeting Rooms")}</span>
        </div>

        <h1 className="text-lg sm:text-2xl font-bold text-foreground tracking-tight">{$ui("Meeting Rooms")}</h1>

        <p className="text-xs sm:text-[13px] text-muted-foreground leading-relaxed hidden sm:block">{$ui("Manage conference rooms, track reservation schedules, and coordinate workspace facilities.")}</p>
      </div>

      {/* Right Controls Bar */}
      {!hideControls && <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
        {/* Actions Row */}
        <div className="flex items-center gap-2 flex-1 sm:flex-none">
          <MeetingRoomsExportMenu
            bookings={bookings}
            rooms={rooms}
            selectedDate={selectedDate}
          />

          {onCreateRoom && (
            <button
              onClick={onCreateRoom}
              className="inline-flex items-center justify-center gap-1.5 bg-muted hover:bg-accent text-foreground border border-border px-3 py-2.5 sm:py-2 rounded-2xl sm:rounded-xl text-xs font-semibold transition-all shadow-2xs cursor-pointer active:scale-95 whitespace-nowrap"
            >
              <i className="ri-add-line text-sm" />
              <span className="hidden sm:inline">{$ui("Add room")}</span>
            </button>
          )}

          <button
            onClick={onOpenBookModal}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 bg-primary hover:bg-primary dark:bg-sky-600 dark:hover:bg-sky-500 text-primary-foreground px-4 py-2.5 sm:py-2 rounded-2xl sm:rounded-xl text-xs sm:text-[13px] font-bold transition-all shadow-sm hover:shadow-md cursor-pointer active:scale-95 whitespace-nowrap"
          >
            <i className="ri-calendar-check-line text-sm" />
            <span>{$ui("Book a room")}</span>
          </button>
        </div>

        {/* View Switcher Segmented Control */}
        <div className="grid grid-cols-3 sm:flex items-center bg-muted p-1.5 rounded-2xl sm:rounded-xl border border-border w-full sm:w-auto">
          {VIEWS.map((v) => {
            const isActive = view === v.id;
            return (
              <button
                key={v.id}
                onClick={() => onView(v.id)}
                className={`px-3 py-2 sm:py-1.5 rounded-xl sm:rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-98 ${
                  isActive
                    ? "bg-primary dark:bg-sky-500 text-primary-foreground dark:text-slate-950 shadow-xs"
                    : "text-foreground hover:text-foreground dark:hover:text-white"
                }`}
              >
                <i className={`${v.icon} text-xs`} />
                <span>{$ui(v.label)}</span>
              </button>
            );
          })}
        </div>
      </div>}
    </div>
  );
});
