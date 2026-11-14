import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { MeetingRoom } from "../../types";
import { getRoomImage } from "../../roomUtils";

interface BookingModalHeaderProps {
  onClose: () => void;
  modalRoom: MeetingRoom;
  isEditing: boolean;
}

export const BookingModalHeader = memo(function BookingModalHeader({
  onClose,
  modalRoom,
  isEditing,
}: BookingModalHeaderProps) {
  const $ui = useAppUiText();
  const roomImage = getRoomImage(modalRoom);

  return (
    <div className="pb-2.5 sm:pb-3 border-b border-border">
      {/* Main Title Row */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="w-8.5 h-8.5 sm:w-9.5 sm:h-9.5 rounded-full bg-muted hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-foreground transition-all cursor-pointer active:scale-95 shrink-0"
            title={$ui("Back")}
          >
            <i className="ri-arrow-left-line text-base sm:text-lg" />
          </button>

          <div className="min-w-0">
            <h2 className="text-base sm:text-xl font-bold text-foreground tracking-tight truncate">
              {isEditing ? $ui("Update Meeting") : $ui("Schedule Meeting")}
            </h2>
            <p className="text-xs sm:text-[13px] text-muted-foreground truncate">{$ui("Safe and secure conference room reservation")}</p>
          </div>
        </div>

        {/* Room Photo Card (Visible on Tablet/Desktop) */}
        {modalRoom && (
          <div className="hidden sm:block relative w-32 h-13 rounded-xl overflow-hidden shadow-xs border border-border shrink-0">
            {roomImage && <img
              src={roomImage}
              alt={modalRoom.name}
              className="w-full h-full object-cover"
            />}
            <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent flex items-end p-1">
              <span className="text-[10px] font-bold text-white px-1.5 py-0.5 rounded bg-black/40 backdrop-blur-xs truncate max-w-full">
                {modalRoom.name}
              </span>
            </div>
          </div>
        )}

        {/* Mobile Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="flex sm:hidden w-8.5 h-8.5 rounded-full hover:bg-accent items-center justify-center text-muted-foreground hover:text-foreground dark:hover:text-slate-200 cursor-pointer shrink-0"
        >
          <i className="ri-close-line text-xl" />
        </button>
      </div>
    </div>
  );
});
