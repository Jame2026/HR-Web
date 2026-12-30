import { useState, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import type { Booking, ApprovalModalState, ReasonModalState } from "../types";

interface UseBookingMutationsProps {
  employeeId: string;
  userEmail?: string | null;
  loadBookings: () => Promise<void>;
  showToast: (type: "success" | "error" | "info", message: string) => void;
}

/** Actions started from the booking detail modal. */
export function useBookingMutations({ employeeId, userEmail, loadBookings, showToast }: UseBookingMutationsProps) {
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [reasonModal, setReasonModal] = useState<ReasonModalState>({
    isOpen: false,
    booking: null,
    action: "cancel",
    reason: "",
  });
  const [approvalModal, setApprovalModal] = useState<ApprovalModalState>({
    isOpen: false,
    booking: null,
    approvedReqs: [],
    declinedReqs: [],
    approvedRef: [],
    declinedRef: [],
    notes: "",
  });

  const isOwnBooking = useCallback(
    (booking: Booking) => booking.booked_by === employeeId || (Boolean(userEmail) && booking.employees?.email === userEmail),
    [employeeId, userEmail],
  );

  const handleCancelOwnBooking = useCallback(async (booking: Booking) => {
    if (!isOwnBooking(booking)) return showToast("error", "You can only cancel your own reservations.");

    try {
      await api.post(`/meetings-training/meeting-rooms/bookings/${encodeURIComponent(booking.id)}/cancel`, { reason: "Cancelled by employee" });
    } catch (error) {
      const { message } = error as { message?: string };
      return showToast("error", message ? `Failed to cancel booking: ${message}` : "Failed to cancel booking.");
    }
    showToast("success", "Reservation cancelled.");
    setSelectedBooking(null);
    void loadBookings();
  }, [isOwnBooking, showToast, loadBookings]);

  return {
    selectedBooking,
    setSelectedBooking,
    reasonModal,
    setReasonModal,
    approvalModal,
    setApprovalModal,
    isOwnBooking,
    handleCancelOwnBooking,
  };
}
