import type { Booking, MeetingRoom } from "../types";
import type { MeetingParams } from "../hooks/useMeetingRoomsParams";
import { DayTimeline, type DayHours } from "./day";
import { isVisible, matchesQuery } from "./day/dayLayout";
import { FilteredEmpty } from "./FilteredEmpty";

interface DayViewProps {
  params: MeetingParams;
  rooms: MeetingRoom[];
  /** Bookings of the selected date. */
  bookings: Booking[];
  hours: DayHours;
  myEmployeeId: string;
  onSlot: (room: MeetingRoom, time: string) => void;
  onBooking: (booking: Booking) => void;
  onClearFilters: () => void;
}

export function DayView({ params, rooms, bookings, onClearFilters, ...timeline }: Readonly<DayViewProps>) {
  if (!rooms.length) return <FilteredEmpty message="No rooms in this branch or floor." onClear={onClearFilters} />;

  const { filter, search } = params;
  const query = { filter, search, myEmployeeId: timeline.myEmployeeId };
  const needle = search.trim().toLowerCase();
  const noMatch = (filter !== "all" || needle !== "") && !rooms.some((room) =>
    (filter === "all" && needle !== "" && room.name.toLowerCase().includes(needle))
    || bookings.some((b) => b.room_id === room.id && isVisible(b) && matchesQuery(b, room, query)));

  return (
    <div className="space-y-3">
      {noMatch && <FilteredEmpty message="No matching bookings or rooms." onClear={onClearFilters} />}
      <DayTimeline {...timeline} date={params.date} rooms={rooms} bookings={bookings} filter={filter} search={search} />
    </div>
  );
}
