import { useRef, useState } from "react";
import { useAuth } from "@/features/auth";
import { useUiText } from "@/hooks/useUiText";
import { api } from "@/shared/lib/apiClient";
import { confirmAction } from "@/shared/components/ui/confirmation";
import { sendBookingNotification } from "../../bookingNotifyUtils";
import { useCurrentBookingEmployee } from "../../hooks/useCurrentBookingEmployee";
import type { Booking, MeetingRoom } from "../../types";
import { zonedNow } from "../day/dayLayout";
import { findClash, shiftEnd, timeError } from "./availability";
import { initialValues, toPayload, type BookRoomInitial, type BookRoomResult, type BookRoomValues } from "./bookRoomModel";
import { useDayBookings } from "./useDayBookings";

const BOOKINGS = "/meetings-training/meeting-rooms/bookings";

export interface BookRoomOptions {
  rooms: MeetingRoom[];
  bookings: Booking[];
  initial: BookRoomInitial;
  editing?: Booking | null;
  timezone: string;
  onClose: (result: BookRoomResult | null) => void;
}

export function useBookRoom({ rooms, bookings, initial, editing, timezone, onClose }: BookRoomOptions) {
  const $ui = useUiText();
  const { user } = useAuth();
  const { currentEmployee } = useCurrentBookingEmployee(user?.email, false, "");
  const [start] = useState(() => initialValues(initial, editing, rooms[0]?.id ?? "", zonedNow(timezone).date));
  const [values, setValues] = useState(start);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState("");
  const busy = useRef(false);
  const createRequest = useRef<{ fingerprint: string; key: string } | null>(null);
  const day = useDayBookings(values.date, bookings, rooms);

  const room = rooms.find((r) => r.id === values.room_id);
  const now = zonedNow(timezone);
  const slot = { roomId: values.room_id, date: values.date, start: values.start_time, end: values.end_time };
  const complete = !!(slot.date && slot.start && slot.end);
  const invalidTime = timeError(slot, now);
  const clash = !invalidTime && !day.checking ? findClash(day.bookings, slot, editing?.id) : undefined;
  const capacityError = room?.capacity && values.attendees_count > room.capacity
    ? $ui("{{value0}} holds up to {{value1}} people.", { value0: room.name, value1: room.capacity })
    : undefined;
  const locked = !!editing && editing.status !== "pending";
  const ready = !!room && !!values.title.trim() && !invalidTime && !day.checking && !day.failed && !clash && !capacityError && !locked;

  const set = (patch: Partial<BookRoomValues>) => {
    setServerError("");
    setValues((prev) => ({ ...prev, ...patch }));
  };
  const setStart = (next: string) => set({ start_time: next, end_time: shiftEnd(values.start_time, values.end_time, next) });

  const requestClose = async () => {
    if (busy.current) return;
    busy.current = true;
    const leave = JSON.stringify(values) === JSON.stringify(start) || await confirmAction($ui("Discard your unsaved changes?"));
    busy.current = false;
    if (leave) onClose(null);
  };

  const submit = async () => {
    if (busy.current || !ready || !room) return;
    if (!currentEmployee?.id) return setServerError("Employee profile not loaded. Please reload.");
    busy.current = true;
    setSaving(true);
    setServerError("");
    const payload = toPayload(values);
    let bookingId = editing?.id;
    try {
      if (editing) {
        await api.put(`${BOOKINGS}/${encodeURIComponent(editing.id)}`, payload);
      } else {
        const fingerprint = JSON.stringify(payload);
        if (createRequest.current?.fingerprint !== fingerprint) createRequest.current = { fingerprint, key: crypto.randomUUID() };
        const created = await api.post<{ id: string }>(BOOKINGS, payload, { headers: { "Idempotency-Key": createRequest.current.key } });
        bookingId = created?.id;
      }
    } catch (error) {
      const failure = error as { status?: number; message?: string };
      setServerError(failure.message || (editing ? "Failed to update reservation." : "Failed to book room."));
      if (failure.status === 409) day.refetch();
      busy.current = false;
      setSaving(false);
      return;
    }
    try {
      if (bookingId) {
        await sendBookingNotification({
          isEdit: !!editing, bookingId, modalRoom: room, bookingForm: values,
          empName: `${currentEmployee.last_name} ${currentEmployee.first_name}`, finalRefreshments: payload.refreshments,
        });
      }
    } catch (error) {
      console.warn("Notification error:", error);
    }
    onClose({ roomName: room.name, start: values.start_time, end: values.end_time });
  };

  return {
    values, set, setStart, room, today: now.date, saving, serverError, ready, locked, capacityError, clash, day,
    timeMessage: complete ? invalidTime : null, available: !invalidTime && !day.checking && !day.failed && !!room,
    requestClose, submit,
  };
}
