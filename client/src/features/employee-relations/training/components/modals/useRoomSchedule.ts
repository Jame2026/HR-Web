import { useState, useEffect, useMemo } from "react";
import { api } from "@/shared/lib/apiClient";
import type { MeetingRoomOption } from "../../types";
import { decodeCourseDescription } from "./courseModalUtils";
import { recordTable } from "@/features/workforce/onboarding/services/recordTable";

export interface RoomBookingItem {
  id: string;
  title: string;
  start_time: string;
  end_time: string;
}

export function useRoomSchedule(
  selectedRoom: MeetingRoomOption | null,
  scheduledDate?: string,
  currentTitle?: string,
  startTime?: string,
  endTime?: string
) {
  const [roomBookings, setRoomBookings] = useState<RoomBookingItem[]>([]);
  const [loadingSchedule, setLoadingSchedule] = useState(false);

  useEffect(() => {
    if (!selectedRoom || !scheduledDate) {
      setRoomBookings([]);
      return;
    }
    let cancelled = false;
    setLoadingSchedule(true);

    const loadRoomSchedule = async () => {
      // Bookings and scheduled courses for this room and day (server checks training access and branch).
      const rb = await api
        .get<RoomBookingItem[]>(`/hr/training/rooms/${selectedRoom.id}/schedule?date=${encodeURIComponent(scheduledDate)}`)
        .catch(() => [] as RoomBookingItem[]);

      const { data: tc } = await recordTable("training_courses")
        .select("id, title, description")
        .is("deleted_at", null);

      if (cancelled) return;

      const merged: RoomBookingItem[] = [];
      const seenTimes = new Set<string>();

      const ownTitle = currentTitle ? `🎓 Training: ${currentTitle}` : null;
      (rb || []).forEach((b) => {
        // The course being edited is not a conflict with itself.
        if (ownTitle && b.title === ownTitle) return;
        if (b.start_time && b.end_time) {
          const sTime = b.start_time.slice(0, 5);
          const eTime = b.end_time.slice(0, 5);
          const timeKey = `${sTime}-${eTime}`;
          seenTimes.add(timeKey);
          merged.push({ id: b.id, title: b.title, start_time: sTime, end_time: eTime });
        }
      });

      (tc || []).forEach((c) => {
        if (c.title === currentTitle) return;
        const { meta } = decodeCourseDescription(c.description);
        if (
          meta.scheduled_date === scheduledDate &&
          meta.location &&
          meta.location.toLowerCase().includes(selectedRoom.name.toLowerCase()) &&
          meta.start_time &&
          meta.end_time
        ) {
          const sTime = meta.start_time.slice(0, 5);
          const eTime = meta.end_time.slice(0, 5);
          const timeKey = `${sTime}-${eTime}`;
          if (!seenTimes.has(timeKey)) {
            seenTimes.add(timeKey);
            merged.push({
              id: c.id,
              title: `🎓 Training: ${c.title}`,
              start_time: sTime,
              end_time: eTime,
            });
          }
        }
      });

      merged.sort((a, b) => a.start_time.localeCompare(b.start_time));
      setRoomBookings(merged);
      setLoadingSchedule(false);
    };

    loadRoomSchedule();
    return () => {
      cancelled = true;
    };
  }, [selectedRoom, scheduledDate, currentTitle]);

  const conflict = useMemo(() => {
    if (!startTime || !endTime || roomBookings.length === 0) return null;
    return (
      roomBookings.find((b) => {
        return startTime < b.end_time && endTime > b.start_time;
      }) || null
    );
  }, [roomBookings, startTime, endTime]);

  return { roomBookings, loadingSchedule, conflict };
}
