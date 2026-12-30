import { useEffect, useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import type { Booking, MeetingRoom } from "../../types";
import { groupByBranch, hourRange, percentOf, toClock, zonedNow, type DayFilter, type DayHours } from "./dayLayout";
import { RoomRow } from "./RoomRow";

export interface DayTimelineProps {
  date: string;
  rooms: MeetingRoom[];
  /** Bookings of `date` only. */
  bookings: Booking[];
  hours: DayHours;
  filter: DayFilter;
  myEmployeeId?: string | null;
  search: string;
  onSlot: (room: MeetingRoom, time: string) => void;
  onBooking: (booking: Booking) => void;
}

function useZonedNow(timeZone: string) {
  const [instant, setInstant] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setInstant(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return zonedNow(timeZone, instant);
}

export function DayTimeline({ date, rooms, bookings, hours, filter, myEmployeeId, search, onSlot, onBooking }: Readonly<DayTimelineProps>) {
  const $ui = useUiText();
  const now = useZonedNow(hours.timezone);
  const range = hourRange(hours, bookings);
  const marks = Array.from({ length: (range.end - range.start) / 60 }, (_, i) => range.start + i * 60);
  const showNow = date === now.date && now.minutes >= range.start && now.minutes <= range.end;

  if (!rooms.length) return <p className="py-8 text-center text-sm text-[#5A627A]">{$ui("No rooms to show.")}</p>;

  return (
    <div>
      <div className="overflow-x-auto [--room-col:140px] sm:[--room-col:200px]">
        <div className="space-y-3" style={{ minWidth: `calc(var(--room-col) + ${marks.length * 96}px)` }}>
          <div className="flex pt-5 text-xs text-[#5A627A]">
            <div className="sticky left-0 z-[5] w-[var(--room-col)] shrink-0 bg-white" />
            <div className="relative flex flex-1">
              {marks.map((mark) => <span key={mark} className="flex-1 pl-1">{toClock(mark)}</span>)}
              {showNow && (
                <span className="absolute -top-5 -translate-x-1/2 whitespace-nowrap font-semibold text-[#D42F67]" style={{ left: `${percentOf(now.minutes, range)}%` }}>
                  {$ui("Now {{time}}", { time: toClock(now.minutes) })}
                </span>
              )}
            </div>
          </div>
          {groupByBranch(rooms).map((group) => (
            <section key={group.name ?? ""} className="overflow-clip rounded-2xl border border-[#DDE1EC] bg-white">
              <h3 className="bg-[#F3F5FA] py-2 text-sm font-semibold text-[#161B2E]">
                <span className="sticky left-0 px-3">{group.name ?? $ui("Location not set")}</span>
              </h3>
              {group.rooms.map((room) => (
                <RoomRow
                  key={room.id}
                  room={room}
                  bookings={bookings.filter((b) => b.room_id === room.id)}
                  date={date}
                  range={range}
                  now={now}
                  query={{ filter, search, myEmployeeId }}
                  onSlot={onSlot}
                  onBooking={onBooking}
                />
              ))}
            </section>
          ))}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#5A627A]">
        <span>{$ui("Click any empty hour to book it.")}</span>
        <span className="flex items-center gap-2">
          <span aria-hidden className="h-3 w-6 rounded border-2 border-dashed border-[#5A627A]" />
          {$ui("Waiting for approval")}
        </span>
      </div>
    </div>
  );
}
