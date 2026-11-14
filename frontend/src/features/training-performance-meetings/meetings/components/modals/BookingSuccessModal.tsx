import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { MeetingRoom, BookingFormData } from "../../types";
import { getRoomFloor, getRoomImage, formatDateDisplay, fmtTime } from "../../roomUtils";

interface BookingSuccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  room: MeetingRoom | null;
  bookingForm: BookingFormData;
  onViewMyBookings: () => void;
}

export const BookingSuccessModal = memo(function BookingSuccessModal({
  isOpen,
  onClose,
  room,
  bookingForm,
  onViewMyBookings,
}: BookingSuccessModalProps) {
  const $ui = useAppUiText();
  if (!isOpen || !room) return null;

  const floor = getRoomFloor(room);
  const roomImg = getRoomImage(room);

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity" onClick={onClose} />

      <div className="relative w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl border border-border animate-in zoom-in-95 duration-200 text-center space-y-4">
        
        {/* Animated Checkmark Badge */}
        <div className="mx-auto w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950/60 border-4 border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-3xl shadow-md animate-bounce">
          <i className="ri-check-line font-bold" />
        </div>

        {/* Heading */}
        <div className="space-y-1">
          <h3 className="text-xl font-bold text-foreground tracking-tight">{$ui("Booking Confirmed!")}</h3>
          <p className="text-xs text-muted-foreground">{$ui("Your meeting room has been successfully reserved.")}</p>
        </div>

        {/* Reservation Card */}
        <div className="p-3.5 bg-muted rounded-2xl border border-border text-left space-y-2.5 shadow-2xs">
          <div className="flex items-center gap-2.5">
            {roomImg && <img src={roomImg} alt={room.name} className="w-12 h-12 rounded-xl object-cover border border-border shrink-0" />}
            <div className="min-w-0">
              <h4 className="font-bold text-xs text-foreground truncate">{room.name}</h4>
              <p className="text-[10.5px] text-muted-foreground">{$ui("Floor")}{" "}{floor}{" "}{$ui("&middot; Max")}{" "}{room.capacity || "—"}{" "}{$ui("ppl")}</p>
            </div>
          </div>

          <div className="pt-2 border-t border-border space-y-1 text-[11px] text-foreground">
            <div className="flex items-center gap-1.5">
              <i className="ri-calendar-line text-primary dark:text-sky-400" />
              <span>{$ui(formatDateDisplay(bookingForm.date))}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <i className="ri-time-line text-primary dark:text-sky-400" />
              <span>{$ui(fmtTime(bookingForm.start_time))} - {$ui(fmtTime(bookingForm.end_time))}</span>
            </div>
            <div className="flex items-center gap-1.5 font-semibold text-foreground">
              <i className="ri-bookmark-line text-emerald-500" />
              <span className="truncate">{bookingForm.title}</span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={onViewMyBookings}
            className="w-full py-3 bg-primary hover:bg-primary dark:bg-sky-600 dark:hover:bg-sky-500 text-primary-foreground text-xs font-bold uppercase tracking-wider rounded-xl shadow-md transition-all cursor-pointer active:scale-98"
          >{$ui("View My Bookings")}</button>
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2 text-xs font-bold text-muted-foreground hover:text-foreground dark:hover:text-slate-300 transition-colors cursor-pointer"
          >{$ui("Back to Rooms")}</button>
        </div>
      </div>
    </div>
  );
});
