import { useEffect, useState } from "react";
import { courseFormApi, type RoomSlot, type TrainingRoom } from "../../api/trainingApi";
import { branchIdOf, type CourseFormValues } from "./courseFormModel";

/** Rooms of the chosen branch, and the booking (if any) that overlaps the chosen slot. */
export function useRoomAvailability(
  values: CourseFormValues,
  saved: CourseFormValues | null,
  courseId: string | null,
  revision: number,
) {
  const [rooms, setRooms] = useState<TrainingRoom[]>([]);
  const [roomsError, setRoomsError] = useState("");
  const [slots, setSlots] = useState<RoomSlot[]>([]);
  const branchId = branchIdOf(values);
  const active = values.locationType === "room";
  const { roomId, date, startTime, endTime } = values;

  useEffect(() => {
    let current = true;
    setRoomsError("");
    courseFormApi.rooms(branchId).then(
      (result) => { if (current) setRooms(result); },
      (error: Error) => { if (current) { setRooms([]); setRoomsError(error.message); } },
    );
    return () => { current = false; };
  }, [branchId]);

  useEffect(() => {
    let current = true;
    setSlots([]);
    if (active && roomId && date) {
      // A failed lookup is not fatal: the server rejects a taken room on save.
      courseFormApi.roomSchedule(roomId, date, branchId, courseId).then(
        (result) => { if (current) setSlots(result); },
        () => undefined,
      );
    }
    return () => { current = false; };
  }, [active, roomId, date, branchId, courseId, revision]);

  // The course's own booking is listed too; it is the one in exactly the saved slot.
  const isOwn = (slot: RoomSlot) => !!saved && saved.locationType === "room" && saved.roomId === roomId
    && saved.date === date && slot.start_time.startsWith(saved.startTime) && slot.end_time.startsWith(saved.endTime);
  const conflict = slots.find(
    (slot) => !isOwn(slot) && slot.start_time.slice(0, 5) < endTime && slot.end_time.slice(0, 5) > startTime,
  );

  return { rooms, roomsError, conflict };
}
