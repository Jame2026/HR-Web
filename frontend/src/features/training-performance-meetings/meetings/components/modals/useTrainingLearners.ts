import { useEffect, useState } from "react";
import { api } from "@/shared/lib/apiClient";
import type { Booking } from "../../types";

export function useTrainingLearners(booking: Booking | null) {
  const [trainingLearners, setTrainingLearners] = useState<{ id: string; name: string; dept?: string }[]>([]);

  useEffect(() => {
    if (!booking || !booking.title?.includes("🎓 Training:")) {
      setTrainingLearners([]);
      return;
    }
    const fetchLearners = async () => {
      const courseId = booking.id.slice("training-".length);
      try {
        const attendees = await api.get<{ id: string; first_name: string; last_name: string; department?: string | null }[]>(`/meetings-training/meeting-rooms/training/${encodeURIComponent(courseId)}/attendees`);
        setTrainingLearners(attendees.map((employee) => ({
          id: employee.id, name: `${employee.last_name} ${employee.first_name}`, dept: employee.department || "Staff",
        })));
      } catch {
        setTrainingLearners([]);
      }
    };
    fetchLearners();
  }, [booking]);

  return trainingLearners;
}
