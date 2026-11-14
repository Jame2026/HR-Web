import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { MeetingRoom, Booking } from "../../types";
import { TimelineHeader } from "./TimelineHeader";
import { TimelineRoomRow } from "./TimelineRoomRow";
import { MobileRoomScheduleList } from "./MobileRoomScheduleList";
import { MobileDayTimelineView } from "./MobileDayTimelineView";

interface TimelineViewContentProps {
  rooms: MeetingRoom[];
  bookings: Booking[];
  selectedDate?: string;
  onSelectDate?: (d: string) => void;
  searchQuery?: string;
  setSearchQuery?: (q: string) => void;
  onOpenBookModal: (room?: MeetingRoom, startTime?: string) => void;
  onSelectBooking: (b: Booking) => void;
  onResetFilters?: () => void;
  onCreateRoom?: () => void;
  canManageRooms?: boolean;
  totalRoomsCount?: number;
  onSelectRoomDetails?: (room: MeetingRoom) => void;
  mobileViewStyle?: "timeline" | "cards";
}

export const TimelineViewContent = memo(function TimelineViewContent({
  rooms,
  bookings,
  selectedDate,
  onSelectDate,
  searchQuery,
  setSearchQuery,
  onOpenBookModal,
  onSelectBooking,
  onResetFilters,
  onCreateRoom,
  canManageRooms,
  totalRoomsCount = 0,
  onSelectRoomDetails,
  mobileViewStyle = "cards",
}: TimelineViewContentProps) {
  const $ui = useAppUiText();
  if (rooms.length === 0) {
    const isFilteredOut = totalRoomsCount > 0;
    return (
      <div className="bg-white rounded-3xl border border-border p-8 sm:p-12 text-center shadow-2xs">
        <div className="w-12 h-12 bg-muted text-muted-foreground rounded-2xl flex items-center justify-center text-2xl mx-auto mb-2">
          <i className="ri-door-open-line" />
        </div>
        <p className="font-extrabold text-sm text-foreground">{$ui("No Meeting Rooms Found")}</p>
        <p className="text-xs text-muted-foreground mt-1 max-w-md mx-auto">
          {isFilteredOut
            ? $ui("No meeting rooms match your floor or search filters for this branch.")
            : $ui("No meeting rooms have been created for this branch yet.")}
        </p>

        <div className="flex items-center justify-center gap-2.5 mt-4">
          {isFilteredOut && onResetFilters && (
            <button
              onClick={onResetFilters}
              className="px-4 py-2 bg-muted hover:bg-slate-200 dark:hover:bg-slate-700 text-foreground text-xs font-bold rounded-xl transition-all cursor-pointer"
            >{$ui("Reset Filters")}</button>
          )}

          {canManageRooms && onCreateRoom && (
            <button
              onClick={onCreateRoom}
              className="px-4 py-2 bg-primary hover:bg-primary text-primary-foreground text-xs font-bold rounded-xl shadow-xs hover:shadow-md transition-all cursor-pointer flex items-center gap-1.5"
            >
              <i className="ri-add-circle-line text-sm" />
              <span>{$ui("Create New Room")}</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Mobile-Friendly Schedule (Timeline Week Slots or Room Cards List) */}
      <div className="block sm:hidden">
        {mobileViewStyle === "timeline" && selectedDate && onSelectDate ? (
          <MobileDayTimelineView
            rooms={rooms}
            bookings={bookings}
            selectedDate={selectedDate}
            onSelectDate={onSelectDate}
            onOpenBookModal={(r, start) => onOpenBookModal(r, start)}
            onSelectBooking={onSelectBooking}
          />
        ) : (
          <MobileRoomScheduleList
            rooms={rooms}
            bookings={bookings}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            onOpenBookModal={(r, start) => onOpenBookModal(r, start)}
            onSelectBooking={onSelectBooking}
            onSelectRoomDetails={onSelectRoomDetails}
          />
        )}
      </div>

      {/* Desktop Wide Timeline Grid */}
      <div className="hidden sm:block bg-white rounded-3xl border border-border shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <TimelineHeader />

          <div className="divide-y divide-border">
            {rooms.map((room) => {
              const roomBookings = bookings.filter((b) => b.room_id === room.id);
              return (
                <TimelineRoomRow
                  key={room.id}
                  room={room}
                  bookings={roomBookings}
                  onOpenBookModal={(r, start) => onOpenBookModal(r, start)}
                  onSelectBooking={onSelectBooking}
                  onSelectRoomDetails={onSelectRoomDetails}
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
});
