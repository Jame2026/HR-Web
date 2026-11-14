import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { MeetingRoom, BookingFormData } from "../../types";

interface BookingModalTitleAttendeesProps {
  modalRoom: MeetingRoom;
  bookingForm: BookingFormData;
  setBookingForm: React.Dispatch<React.SetStateAction<BookingFormData>>;
}

export const BookingModalTitleAttendees = memo(function BookingModalTitleAttendees({
  modalRoom,
  bookingForm,
  setBookingForm,
}: BookingModalTitleAttendeesProps) {
  const $ui = useAppUiText();
  return (
    <div className="flex items-end gap-2.5">
      {/* Meeting Title */}
      <div className="flex-1 min-w-0 space-y-1">
        <label className="text-xs font-bold text-foreground block">{$ui("Meeting Title")}<span className="text-rose-500">*</span>
        </label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-muted-foreground">
            <i className="ri-file-text-line text-sm text-primary dark:text-sky-400" />
          </div>
          <input
            type="text"
            required
            value={bookingForm.title}
            onChange={(e) => setBookingForm((prev) => ({ ...prev, title: e.target.value }))}
            placeholder={$ui("Enter meeting title...")}
            className="w-full pl-8 pr-3 py-1.5 h-8.5 bg-muted border border-border rounded-xl text-xs font-medium text-foreground placeholder:text-muted-foreground focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary dark:focus:border-sky-400 shadow-2xs transition-all"
          />
        </div>
      </div>

      {/* Attendees */}
      <div className="w-22 sm:w-26 shrink-0 space-y-1">
        <label className="text-xs font-bold text-foreground block">{$ui("Attendees")}</label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-muted-foreground">
            <i className="ri-user-line text-xs" />
          </div>
          <input
            type="number"
            min={1}
            max={modalRoom.capacity || 100}
            value={bookingForm.attendees_count}
            onChange={(e) =>
              setBookingForm((prev) => ({
                ...prev,
                attendees_count: Math.max(1, Number(e.target.value) || 1),
              }))
            }
            className="w-full pl-6 pr-5 py-1.5 h-8.5 bg-muted border border-border rounded-xl text-xs font-semibold text-foreground focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary dark:focus:border-sky-400 shadow-2xs text-center transition-all"
          />
          <div className="absolute inset-y-0 right-0 pr-2 flex items-center pointer-events-none text-muted-foreground">
            <i className="ri-arrow-down-s-line text-xs" />
          </div>
        </div>
      </div>
    </div>
  );
});
