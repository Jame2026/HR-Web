import { useState, useCallback, useRef } from "react";
import { api } from "@/shared/lib/apiClient";
import type { MeetingRoom, Booking, BookingEmployee } from "../types";
import { fmtTime } from "../roomUtils";
import { useBookingFormState } from "./useBookingFormState";
import { sendBookingNotification } from "../bookingNotifyUtils";

interface UseBookingMutationsProps {
  rooms: MeetingRoom[];
  bookings: Booking[];
  employeeId: string;
  currentEmployee: BookingEmployee | null;
  selectedDate: string;
  userEmail?: string | null;
  loadBookings: () => Promise<void>;
  showToast: (type: "success" | "error" | "info", message: string) => void;
}

export function useBookingMutations({
  rooms,
  bookings,
  employeeId,
  currentEmployee,
  selectedDate,
  userEmail,
  loadBookings,
  showToast,
}: UseBookingMutationsProps) {
  const [saving, setSaving] = useState(false);
  const [processingAction, setProcessingAction] = useState(false);
  const createRequest = useRef<{ fingerprint: string; key: string } | null>(null);

  const state = useBookingFormState({
    rooms,
    bookings,
    employeeId,
    selectedDate,
    userEmail,
    showToast,
  });

  const handleBook = useCallback(async () => {
    const { modalRoom, bookingForm, editingBooking, checkOverlap } = state;
    if (!modalRoom) return showToast("error", "Please select a meeting room.");
    if (!employeeId) return showToast("error", "Employee profile not loaded. Please reload.");
    if (!bookingForm.title.trim()) return showToast("error", "Please enter a meeting title.");
    if (bookingForm.end_time <= bookingForm.start_time) {
      return showToast("error", "End time must be after start time.");
    }

    if (modalRoom.capacity && bookingForm.attendees_count > modalRoom.capacity) {
      return showToast("error", `Attendees (${bookingForm.attendees_count} ppl) exceeds ${modalRoom.name} capacity (max ${modalRoom.capacity} ppl).`);
    }

    const conflict = checkOverlap(modalRoom.id, bookingForm.date, bookingForm.start_time, bookingForm.end_time, editingBooking?.id);
    if (conflict) {
      return showToast("error", `${modalRoom.name} is already booked (${conflict.status}) by ${conflict.employees?.first_name || "another member"} from ${fmtTime(conflict.start_time)} to ${fmtTime(conflict.end_time)}.`);
    }

    setSaving(true);
    const finalRequirements = [...bookingForm.selected_requirements, bookingForm.custom_requirements.trim()].filter(Boolean).join(", ") || "None";
    const finalRefreshments = [...bookingForm.selected_refreshments, bookingForm.custom_refreshments.trim()].filter(Boolean).join(", ") || "None";
    const empName = currentEmployee ? `${currentEmployee.last_name} ${currentEmployee.first_name}` : "An employee";

    if (editingBooking) {
      if (editingBooking.status !== "pending") {
        setSaving(false);
        return showToast("error", "Approved reservations cannot be edited.");
      }

      try {
        await api.patch(`/hr/meeting-rooms/bookings/${encodeURIComponent(editingBooking.id)}`, {
        room_id: modalRoom.id,
        title: bookingForm.title.trim(),
        date: bookingForm.date,
        start_time: bookingForm.start_time,
        end_time: bookingForm.end_time,
        attendees_count: Number(bookingForm.attendees_count) || 1,
        special_requirements: finalRequirements,
        refreshments: finalRefreshments,
      });
      } catch (error: any) {
        setSaving(false);
        return showToast("error", error?.status === 409 ? `${modalRoom.name} already has a conflicting reservation for this time slot.` : error?.message || "Failed to update reservation.");
      }
      setSaving(false);

      try {
        await sendBookingNotification({ isEdit: true, bookingId: editingBooking.id, modalRoom, bookingForm, empName, finalRefreshments });
      } catch (err) {
        console.warn("Notification error:", err);
      }
      showToast("success", "Booking updated successfully!");
      state.setEditingBooking(null);
      state.setModalRoom(null);
      loadBookings();
      return;
    }

    let created: { id: string };
    const payload = {
      room_id: modalRoom.id,
      title: bookingForm.title.trim(),
      date: bookingForm.date,
      start_time: bookingForm.start_time,
      end_time: bookingForm.end_time,
      attendees_count: Number(bookingForm.attendees_count) || 1,
      special_requirements: finalRequirements,
      refreshments: finalRefreshments,
    };
    const fingerprint = JSON.stringify(payload);
    if (!createRequest.current || createRequest.current.fingerprint !== fingerprint) {
      createRequest.current = { fingerprint, key: crypto.randomUUID() };
    }
    try {
      created = await api.post<{ id: string }>("/hr/meeting-rooms/bookings", payload, {
        headers: { "Idempotency-Key": createRequest.current.key },
      });
    } catch (error: any) {
      setSaving(false);
      return showToast("error", error?.status === 409
        ? `${modalRoom.name} already has a conflicting reservation for this time slot.`
        : error?.message || "Failed to book room.");
    }
    setSaving(false);
    createRequest.current = null;

    try {
      if (created?.id) {
        await sendBookingNotification({ isEdit: false, bookingId: created.id, modalRoom, bookingForm, empName, finalRefreshments });
      }
    } catch (err) {
      console.warn("Notification error:", err);
    }
    showToast("success", `Booking submitted for ${modalRoom.name} (Pending Admin/HR Approval)!`);
    state.setModalRoom(null);
    loadBookings();
  }, [state, employeeId, currentEmployee, showToast, loadBookings]);

  const handleCancelOwnBooking = useCallback(async (booking: Booking) => {
    const isCreator = booking.booked_by === employeeId || (Boolean(userEmail) && booking.employees?.email === userEmail);
    if (!isCreator) return showToast("error", "You can only cancel your own reservations.");

    setProcessingAction(true);
    try {
      await api.post(`/hr/meeting-rooms/bookings/${encodeURIComponent(booking.id)}/cancel`, { reason: "Cancelled by employee" });
    } catch (error: any) {
      setProcessingAction(false);
      return showToast("error", error?.message ? `Failed to cancel booking: ${error.message}` : "Failed to cancel booking.");
    }
    setProcessingAction(false);

    showToast("success", "Reservation cancelled.");
    state.setSelectedBooking(null);
    loadBookings();
  }, [employeeId, userEmail, showToast, loadBookings, state]);

  return {
    modalRoom: state.modalRoom,
    setModalRoom: state.setModalRoom,
    editingBooking: state.editingBooking,
    setEditingBooking: state.setEditingBooking,
    selectedBooking: state.selectedBooking,
    setSelectedBooking: state.setSelectedBooking,
    saving,
    processingAction,
    setProcessingAction,
    bookingForm: state.bookingForm,
    setBookingForm: state.setBookingForm,
    reasonModal: state.reasonModal,
    setReasonModal: state.setReasonModal,
    approvalModal: state.approvalModal,
    setApprovalModal: state.setApprovalModal,
    openBookModal: state.openBookModal,
    openEditModal: state.openEditModal,
    checkOverlap: state.checkOverlap,
    handleBook,
    handleCancelOwnBooking,
  };
}
