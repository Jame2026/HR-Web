import { useState, useCallback, useEffect } from "react";
import { useMeetingRoomsData } from "./useMeetingRoomsData";
import { useMeetingRoomsParams } from "./useMeetingRoomsParams";
import { useBookingMutations } from "./useBookingMutations";

export function useMeetingRooms() {
  const [toast, setToast] = useState<{ type: "success" | "error" | "info"; message: string } | null>(null);

  const showToast = useCallback((type: "success" | "error" | "info", message: string) => {
    setToast({ type, message });
  }, []);

  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(null), 4000);
      return () => clearTimeout(t);
    }
  }, [toast]);

  const url = useMeetingRoomsParams();
  const data = useMeetingRoomsData(url.params.date);
  const mutations = useBookingMutations({
    employeeId: data.employeeId,
    userEmail: data.user?.email,
    loadBookings: data.loadBookings,
    showToast,
  });

  return { toast, showToast, ...data, ...url, ...mutations };
}
