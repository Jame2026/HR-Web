import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useEffect } from "react";
import { api } from "@/shared/lib/apiClient";
import { notify } from "@/lib/notify";
import { notifyTelegramEvent, escapeTelegramHtml, hrNexusUrl } from "@/lib/telegramNotify";
import type { MeetingRoom, ApprovalModalState, BookingEmployee } from "../../types";
import { FloorBadge } from "../FloorBadge";
import { getRoomFloor, fmtTime, formatDateDisplay } from "../../roomUtils";
import { ApprovalReviewItemsList } from "./ApprovalReviewItemsList";

interface ApprovalReviewModalProps {
  approvalModal: ApprovalModalState;
  onClose: () => void;
  rooms: MeetingRoom[];
  currentEmployee: BookingEmployee | null;
  roleName?: string;
  loadBookings: () => Promise<void>;
  showToast: (type: "success" | "error" | "info", message: string) => void;
}

export const ApprovalReviewModal = memo(function ApprovalReviewModal({
  approvalModal,
  onClose,
  rooms,
  currentEmployee,
  loadBookings,
  showToast,
}: ApprovalReviewModalProps) {
  const $ui = useAppUiText();
  const { isOpen, booking } = approvalModal;
  const [approvedReqs, setApprovedReqs] = useState<string[]>([]);
  const [declinedReqs, setDeclinedReqs] = useState<string[]>([]);
  const [approvedRef, setApprovedRef] = useState<string[]>([]);
  const [declinedRef, setDeclinedRef] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (booking) {
      const rawReqs = (booking.special_requirements || "").split(",").map((s) => s.trim()).filter((s) => s && s !== "None");
      setApprovedReqs(rawReqs);
      setDeclinedReqs([]);
      const rawRef = (booking.refreshments || "").split(",").map((s) => s.trim()).filter((s) => s && s !== "None");
      setApprovedRef(rawRef);
      setDeclinedRef([]);
      setNotes("");
    }
  }, [booking]);

  if (!isOpen || !booking) return null;

  const targetRoom = rooms.find((r) => r.id === booking.room_id);
  const roomFloor = getRoomFloor(targetRoom);
  const isVIP = roomFloor === 5;

  const toggleReq = (item: string) => {
    if (approvedReqs.includes(item)) {
      setApprovedReqs((p) => p.filter((x) => x !== item));
      setDeclinedReqs((p) => [...p, item]);
    } else {
      setDeclinedReqs((p) => p.filter((x) => x !== item));
      setApprovedReqs((p) => [...p, item]);
    }
  };

  const toggleRef = (item: string) => {
    if (approvedRef.includes(item)) {
      setApprovedRef((p) => p.filter((x) => x !== item));
      setDeclinedRef((p) => [...p, item]);
    } else {
      setDeclinedRef((p) => p.filter((x) => x !== item));
      setApprovedRef((p) => [...p, item]);
    }
  };

  const handleConfirmApproval = async () => {
    setProcessing(true);
    const approverName = currentEmployee ? `${currentEmployee.last_name} ${currentEmployee.first_name}` : "Management";

    const isSynthetic = booking.id.startsWith("training-");
    let targetBookingId = booking.id;
    try {
      const response = await api.post<{ booking_id?: string; id?: string }>(`/meetings-training/meeting-rooms/bookings/${encodeURIComponent(booking.id)}/decision`, {
        status: "approved",
        approved_requirements: approvedReqs.join(", ") || "None",
        declined_requirements: declinedReqs.join(", ") || "None",
        approved_refreshments: approvedRef.join(", ") || "None",
        declined_refreshments: declinedRef.join(", ") || "None",
        approval_notes: notes.trim() || null,
        ...(isSynthetic ? { synthetic: {
          room_id: booking.room_id, date: booking.date, start_time: booking.start_time.slice(0, 5), end_time: booking.end_time.slice(0, 5),
          title: booking.title, attendees_count: booking.attendees_count || 10,
        } } : {}),
      });
      targetBookingId = response.booking_id || response.id || targetBookingId;
    } catch (error: any) {
      setProcessing(false);
      return showToast("error", error?.message || "Failed to approve booking.");
    }
    setProcessing(false);

    await notify({
      source: "meeting_rooms",
      type: "info",
      title: "Meeting Room Booking Approved",
      message: `Your reservation for ${targetRoom?.name} on ${booking.date} (${fmtTime(booking.start_time)}–${fmtTime(booking.end_time)}) was approved.`,
      entityId: targetBookingId,
      skipTelegram: true,
    });

    notifyTelegramEvent(
      `✅ <b>Room Booking Approved</b>\n\n🏢 <b>Room:</b> ${escapeTelegramHtml(targetRoom?.name || "")} (Floor ${roomFloor})\n📅 <b>When:</b> ${booking.date}, ${fmtTime(booking.start_time)}–${fmtTime(booking.end_time)}\n📌 <b>Title:</b> ${escapeTelegramHtml(booking.title)}\n👤 <b>Approved By:</b> ${escapeTelegramHtml(approverName)}`,
      { text: "Open in HR Nexus", url: hrNexusUrl("/meeting-rooms") }
    );

    showToast("success", "Reservation approved!");
    onClose();
    loadBookings();
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-white rounded-3xl p-6 sm:p-8 shadow-2xl animate-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto space-y-4 text-xs">
        <div className="flex items-center justify-between pb-3 border-b border-border">
          <div>
            <span className="text-[10px] font-mono text-emerald-600 font-bold uppercase tracking-wider block">{$ui("MANAGER APPROVAL REVIEW")}</span>
            <h3 className="text-base font-extrabold text-foreground mt-0.5">{$ui("Approve Meeting Reservation")}</h3>
          </div>
          <button type="button" onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-accent flex items-center justify-center text-muted-foreground cursor-pointer">
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <div className="p-3.5 bg-muted rounded-2xl border border-border space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">{$ui("Workspace:")}</span>
            <div className="flex items-center gap-1.5 font-bold text-foreground">
              <span>{targetRoom?.name}</span>
              <FloorBadge floor={roomFloor} size="sm" isVIP={isVIP} />
            </div>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">{$ui("Date & Time:")}</span>
            <span className="font-bold text-foreground">{$ui(formatDateDisplay(booking.date))}{" "}{$ui("&middot;")}{" "}{$ui(fmtTime(booking.start_time))}–{$ui(fmtTime(booking.end_time))}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">{$ui("Requested By:")}</span>
            <span className="font-bold text-foreground">{booking.employees?.last_name} {booking.employees?.first_name}</span>
          </div>
        </div>

        <ApprovalReviewItemsList
          approvedReqs={approvedReqs}
          declinedReqs={declinedReqs}
          onToggleReq={toggleReq}
          approvedRef={approvedRef}
          declinedRef={declinedRef}
          onToggleRef={toggleRef}
        />

        <div>
          <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Approval Note / Instructions (Optional)")}</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={$ui("e.g., Confirmed with Facilities team...")}
            className="w-full px-3.5 py-2 bg-muted border border-border rounded-xl text-xs focus:bg-white focus:outline-none focus:border-primary"
          />
        </div>

        <div className="pt-3 border-t border-border flex items-center justify-end gap-2.5">
          <button type="button" onClick={onClose} className="px-4 py-2 font-bold text-muted-foreground hover:text-foreground rounded-xl hover:bg-accent cursor-pointer">{$ui("Cancel")}</button>
          <button
            type="button"
            onClick={handleConfirmApproval}
            disabled={processing}
            className="px-5 py-2 font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs cursor-pointer disabled:opacity-50"
          >
            {processing ? $ui("Approving...") : $ui("Confirm Approval")}
          </button>
        </div>
      </div>
    </div>
  );
});
