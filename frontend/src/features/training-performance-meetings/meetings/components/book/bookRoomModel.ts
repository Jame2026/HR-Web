import type { Booking, BookingFormData } from "../../types";
import { REFRESHMENTS_OPTIONS, SPECIAL_REQUIREMENTS_OPTIONS } from "../../constants";
import { shiftEnd } from "./availability";

export interface BookRoomInitial { roomId?: string; date?: string; start?: string }
export interface BookRoomResult { roomName: string; start: string; end: string }
export type BookRoomValues = BookingFormData & { room_id: string };

/** Splits a stored "A, B, free text" list back into ticked options and the free text. */
function splitExtras(stored: string | null | undefined, options: { label: string }[]) {
  const parts = (stored ?? "").split(", ").filter((part) => part && part !== "None");
  const known = new Set(options.map((o) => o.label));
  return { selected: parts.filter((p) => known.has(p)), custom: parts.filter((p) => !known.has(p)).join(", ") };
}

const joinExtras = (selected: string[], custom: string) => [...selected, custom.trim()].filter(Boolean).join(", ") || "None";

export function initialValues(initial: BookRoomInitial, editing: Booking | null | undefined, firstRoomId: string, today: string): BookRoomValues {
  const start = editing?.start_time.slice(0, 5) ?? initial.start ?? "";
  const requirements = splitExtras(editing?.special_requirements, SPECIAL_REQUIREMENTS_OPTIONS);
  const refreshments = splitExtras(editing?.refreshments, REFRESHMENTS_OPTIONS);
  return {
    room_id: editing?.room_id ?? initial.roomId ?? firstRoomId,
    title: editing?.title ?? "",
    date: editing?.date ?? initial.date ?? today,
    start_time: start,
    end_time: editing?.end_time.slice(0, 5) ?? shiftEnd("", "", start),
    attendees_count: editing?.attendees_count ?? 1,
    selected_requirements: requirements.selected,
    custom_requirements: requirements.custom,
    selected_refreshments: refreshments.selected,
    custom_refreshments: refreshments.custom,
  };
}

export const toPayload = (values: BookRoomValues) => ({
  room_id: values.room_id,
  title: values.title.trim(),
  date: values.date,
  start_time: values.start_time,
  end_time: values.end_time,
  attendees_count: values.attendees_count || 1,
  special_requirements: joinExtras(values.selected_requirements, values.custom_requirements),
  refreshments: joinExtras(values.selected_refreshments, values.custom_refreshments),
});

