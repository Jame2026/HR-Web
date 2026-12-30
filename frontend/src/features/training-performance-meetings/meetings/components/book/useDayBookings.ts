import { useEffect, useState } from "react";
import { api } from "@/shared/lib/apiClient";
import { mapTrainingCoursesToBookings } from "../../trainingBookingAdapter";
import type { Booking, MeetingRoom } from "../../types";

interface Fetched { date: string; attempt: number; list: Booking[] | null }

/**
 * Bookings to check a date against. Uses the loaded ones when they include the date,
 * otherwise (or after `refetch`) asks the API for that day.
 */
export function useDayBookings(date: string, loaded: Booking[], rooms: MeetingRoom[]) {
  const [attempt, setAttempt] = useState(0);
  const [fetched, setFetched] = useState<Fetched | null>(null);
  const covered = loaded.some((b) => b.date === date);
  const needed = !!date && (!covered || attempt > 0);

  useEffect(() => {
    if (!needed) return;
    let active = true;
    const day = encodeURIComponent(date);
    api.get<{ bookings: Booking[]; training_courses?: unknown[] }>(`/meetings-training/meeting-rooms/bookings?from=${day}&to=${day}`)
      .then((result) => {
        const training = mapTrainingCoursesToBookings({
          trainingData: result.training_courses ?? [], roomsList: rooms, from: date, to: date,
          canViewCrossBranch: true, targetBranch: "", existingBookings: result.bookings,
        });
        if (active) setFetched({ date, attempt, list: [...result.bookings, ...training] });
      })
      .catch(() => { if (active) setFetched({ date, attempt, list: null }); });
    return () => { active = false; };
  }, [needed, date, attempt, rooms]);

  const current = needed && fetched?.date === date && fetched.attempt === attempt ? fetched : null;
  return {
    bookings: needed ? current?.list ?? [] : loaded,
    checking: needed && !current,
    failed: needed && current?.list === null,
    refetch: () => setAttempt((n) => n + 1),
  };
}
