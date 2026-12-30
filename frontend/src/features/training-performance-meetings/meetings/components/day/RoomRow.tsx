import { useUiText } from "@/hooks/useUiText";
import type { Booking, MeetingRoom } from "../../types";
import { BookingBlock } from "./BookingBlock";
import { freeStart, isPast, layoutBookings, matchesQuery, percentOf, toClock, type DayQuery, type MinuteRange } from "./dayLayout";

const LANE_HEIGHT = 60;

interface Props {
  room: MeetingRoom;
  bookings: Booking[];
  date: string;
  range: MinuteRange;
  now: { date: string; minutes: number };
  query: DayQuery;
  onSlot: (room: MeetingRoom, time: string) => void;
  onBooking: (booking: Booking) => void;
}

export function RoomRow({ room, bookings, date, range, now, query, onSlot, onBooking }: Readonly<Props>) {
  const $ui = useUiText();
  const { items, lanes } = layoutBookings(bookings);
  const hours = Array.from({ length: (range.end - range.start) / 60 }, (_, i) => range.start + i * 60);
  const active = query.filter !== "all" || query.search.trim() !== "";
  const needle = query.search.trim().toLowerCase();
  const roomMatches = !active || (needle !== "" && query.filter === "all" && room.name.toLowerCase().includes(needle))
    || items.some(({ booking }) => matchesQuery(booking, room, query));
  const showNow = date === now.date && now.minutes >= range.start && now.minutes <= range.end;

  return (
    <div className="flex border-t border-[#DDE1EC]">
      <div className="sticky left-0 z-[5] flex w-[var(--room-col)] shrink-0 items-center gap-2 border-r border-[#DDE1EC] bg-white px-3 py-2">
        <div className={`flex min-w-0 items-center gap-2 ${roomMatches ? "" : "opacity-40"}`}>
          <span aria-hidden className="h-3 w-3 shrink-0 rounded-[3px]" style={{ background: room.color }} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[#161B2E]">{room.name}</p>
            <p className="truncate text-xs text-[#5A627A]">
              {room.capacity == null
                ? $ui("Floor {{floor}}", { floor: room.floor })
                : $ui("Floor {{floor}}, {{seats}} seats", { floor: room.floor, seats: room.capacity })}
            </p>
          </div>
        </div>
      </div>
      <div className="relative flex-1" style={{ height: lanes * LANE_HEIGHT }}>
        <div className="absolute inset-0 flex">
          {hours.map((hour) => {
            const free = freeStart(hour, bookings);
            const cell = "h-full flex-1 border-r border-[#DDE1EC] last:border-r-0";
            if (free === null) return <span key={hour} className={cell} />;
            const time = toClock(free);
            return (
              <button
                key={hour}
                type="button"
                disabled={isPast(date, free, now)}
                onClick={() => onSlot(room, time)}
                aria-label={$ui("Book {{room}} at {{time}}", { room: room.name, time })}
                className={`${cell} enabled:hover:bg-[#F3F5FA] disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#161B2E]`}
              />
            );
          })}
        </div>
        {showNow && (
          <span aria-hidden className="pointer-events-none absolute inset-y-0 z-[1] w-0.5 bg-[#D42F67]" style={{ left: `${percentOf(now.minutes, range)}%` }} />
        )}
        {items.map(({ booking, start, end, lane }) => (
          <BookingBlock
            key={booking.id}
            booking={booking}
            color={room.color}
            minutes={end - start}
            faded={active && !matchesQuery(booking, room, query)}
            onClick={onBooking}
            style={{
              left: `${percentOf(start, range)}%`,
              width: `${percentOf(end, range) - percentOf(start, range)}%`,
              top: lane * LANE_HEIGHT + 4,
              height: LANE_HEIGHT - 8,
            }}
          />
        ))}
      </div>
    </div>
  );
}
