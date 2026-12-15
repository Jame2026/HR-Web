import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { api } from "@/shared/lib/apiClient";
import { notify } from "@/lib/notify";
import { notifyTelegramEvent, escapeTelegramHtml, hrNexusUrl } from "@/lib/telegramNotify";
import type { MeetingRoom, ReasonModalState, BookingEmployee } from "../../types";
import { PRESET_CANCELLATION_REASONS } from "../../constants";
import { fmtTime } from "../../roomUtils";

interface CancellationReasonModalProps {
  reasonModal: ReasonModalState;
  setReasonModal: React.Dispatch<React.SetStateAction<ReasonModalState>>;
  onClose: () => void;
  rooms: MeetingRoom[];
  currentEmployee: BookingEmployee | null;
  roleName?: string;
  loadBookings: () => Promise<void>;
  showToast: (type: "success" | "error" | "info", message: string) => void;
}

export const CancellationReasonModal = memo(function CancellationReasonModal({
  reasonModal,
  setReasonModal,
  onClose,
  rooms,
  currentEmployee,
  loadBookings,
  showToast,
}: CancellationReasonModalProps) {
  const $ui = useAppUiText();
  const { isOpen, booking, action, reason } = reasonModal;
  if (!isOpen || !booking) return null;

  const isReject = action === "reject";
  const targetRoom = rooms.find((r) => r.id === booking.room_id);

  const handleConfirm = async () => {
    const finalReason = reason.trim() || (isReject ? "Rejected by Admin" : "Cancelled by Admin");
    const actorName = currentEmployee
      ? `${currentEmployee.last_name} ${currentEmployee.first_name}`
      : "Management";

    const isSynthetic = booking.id.startsWith("training-");
    let targetBookingId = booking.id;
    try {
      const response = await api.post<{ booking_id?: string; id?: string }>(`/meetings-training/meeting-rooms/bookings/${encodeURIComponent(booking.id)}/decision`, {
        status: isReject ? "rejected" : "cancelled", reason: finalReason,
        ...(isSynthetic ? { synthetic: {
          room_id: booking.room_id, date: booking.date, start_time: booking.start_time.slice(0, 5), end_time: booking.end_time.slice(0, 5),
          title: booking.title, attendees_count: booking.attendees_count || 10,
        } } : {}),
      });
      targetBookingId = response.booking_id || response.id || targetBookingId;
    } catch (error: any) {
      showToast("error", error?.message || `Failed to ${action} booking.`);
      return;
    }

    if (!targetBookingId) {
      showToast("error", `Failed to ${action} booking.`);
      return;
    }

    await notify({
      source: "meeting_rooms",
      type: isReject ? "warning" : "info",
      title: `Meeting Room Booking ${isReject ? "Rejected" : "Cancelled"}`,
      message: `Your booking for ${targetRoom?.name} on ${booking.date} (${fmtTime(booking.start_time)}–${fmtTime(booking.end_time)}) was ${isReject ? "rejected" : "cancelled"}. Reason: ${finalReason}`,
      entityId: targetBookingId,
      skipTelegram: true,
    });

    notifyTelegramEvent(
      `❌ <b>Room Booking ${isReject ? "Rejected" : "Cancelled"}</b>\n\n🏢 <b>Room:</b> ${escapeTelegramHtml(targetRoom?.name || "")}\n📅 <b>When:</b> ${booking.date}, ${fmtTime(booking.start_time)}–${fmtTime(booking.end_time)}\n📌 <b>Title:</b> ${escapeTelegramHtml(booking.title)}\n📝 <b>Reason:</b> ${escapeTelegramHtml(finalReason)}\n👤 <b>By:</b> ${escapeTelegramHtml(actorName)}`,
      { text: "Open in HR Nexus", url: hrNexusUrl("/meeting-rooms") }
    );

    showToast("success", `Booking ${isReject ? "rejected" : "cancelled"}.`);
    onClose();
    loadBookings();
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={onClose} />
      <div className="relative w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-2xl animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center text-lg">
              <i className="ri-error-warning-line" />
            </div>
            <h3 className="text-base font-extrabold text-foreground">
              {isReject ? $ui("Reject Reservation") : $ui("Cancel Reservation")}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-accent flex items-center justify-center text-muted-foreground cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <p className="text-xs text-muted-foreground mb-3 leading-relaxed">{$ui("Please specify why this reservation for")}{" "}
          <strong className="text-foreground">{targetRoom?.name}</strong>{" "}{$ui("on")}{" "}
          <strong className="text-foreground">{booking.date}</strong>{" "}{$ui("is being")}{" "}{action}{$ui("ed.")}</p>

        {/* Preset Reasons */}
        <div className="mb-3 space-y-1">
          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">{$ui("Quick Reason Presets")}</span>
          <div className="flex flex-col gap-1 max-h-36 overflow-y-auto pr-1">
            {PRESET_CANCELLATION_REASONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setReasonModal((prev) => ({ ...prev, reason: r }))}
                className="p-2 rounded-xl bg-muted hover:bg-accent border border-border text-left text-[11px] font-medium text-foreground transition-colors cursor-pointer"
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        {/* Custom Reason */}
        <div className="mb-4">
          <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Custom Explanation")}</label>
          <textarea
            rows={2}
            value={reason}
            onChange={(e) => setReasonModal((prev) => ({ ...prev, reason: e.target.value }))}
            placeholder={$ui("Type explanation...")}
            className="w-full px-3 py-2 bg-muted border border-border rounded-xl text-xs text-foreground focus:bg-white focus:outline-none focus:border-primary font-medium resize-none"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-xs font-bold text-muted-foreground hover:text-foreground hover:bg-accent rounded-xl transition-colors cursor-pointer"
          >{$ui("Go Back")}</button>
          <button
            type="button"
            onClick={handleConfirm}
            className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer"
          >{$ui("Confirm")}{isReject ? $ui("Rejection") : $ui("Cancellation")}
          </button>
        </div>
      </div>
    </div>
  );
});
