import { useUiText } from "@/hooks/useUiText";
import { fmtTime } from "../../roomUtils";
import type { Booking } from "../../types";
import { hostName } from "./dayLayout";

interface Props {
  booking: Booking;
  color: string;
  minutes: number;
  faded: boolean;
  style: React.CSSProperties;
  onClick: (booking: Booking) => void;
}

export function BookingBlock({ booking, color, minutes, faded, style, onClick }: Readonly<Props>) {
  const $ui = useUiText();
  const pending = booking.status === "pending";
  const time = `${fmtTime(booking.start_time)} – ${fmtTime(booking.end_time)}`;
  const host = hostName(booking);
  const label = [booking.title, time, host, pending ? $ui("Waiting for approval") : ""].filter(Boolean).join(", ");

  return (
    <button
      type="button"
      onClick={() => onClick(booking)}
      title={label}
      aria-label={label}
      className={`absolute z-[2] flex flex-col justify-center overflow-hidden rounded-lg px-2 text-left text-[#161B2E] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#161B2E] ${faded ? "opacity-30" : ""}`}
      style={{
        ...style,
        background: pending ? "#fff" : `color-mix(in srgb, ${color} 16%, white)`,
        border: pending ? `2px dashed ${color}` : `1px solid ${color}`,
      }}
    >
      <span className="truncate text-xs font-semibold">{booking.title}</span>
      {minutes >= 45 && <span className="truncate text-[11px]">{time}</span>}
      {minutes >= 90 && host && <span className="truncate text-[11px] text-[#5A627A]">{host}</span>}
    </button>
  );
}
