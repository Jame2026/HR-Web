import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";
import type { MeetingRoom, Booking } from "../../types";
import { FloorBadge } from "../FloorBadge";
import { getRoomFloor, getRoomImage, fmtTime } from "../../roomUtils";

interface RoomDetailsModalProps {
  room: MeetingRoom | null;
  bookings: Booking[];
  onClose: () => void;
  onBookRoom: (room: MeetingRoom) => void;
  canManageRooms?: boolean;
  onEditRoom?: (room: MeetingRoom) => void;
}

export const RoomDetailsModal = memo(function RoomDetailsModal({
  room, bookings, onClose, onBookRoom, canManageRooms, onEditRoom,
}: RoomDetailsModalProps) {
  const $ui = useAppUiText();
  useEffect(() => {
    if (!room) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prevOverflow; };
  }, [room]);

  const floor = getRoomFloor(room);
  const isVIP = floor === 5;
  const roomImg = getRoomImage(room);
  const roomBookings = room ? bookings.filter((b) => b.room_id === room.id) : [];
  const hasBookings = roomBookings.length > 0;

  const amenities = useMemo(() => {
    if (!room) return [];
    return room.amenities || [];
  }, [room]);

  if (!room) return null;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-0 sm:p-4 w-screen h-screen">
      <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity" onClick={onClose} />

      <div className="relative w-full sm:max-w-md h-full sm:h-auto max-h-[100dvh] sm:max-h-[90vh] bg-white rounded-none sm:rounded-3xl shadow-2xl border-0 sm:border border-border animate-in slide-in-from-bottom-6 sm:zoom-in-95 duration-200 overflow-y-auto space-y-4 pb-8 sm:pb-6">
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-md px-4 py-3 border-b border-border flex items-center justify-between">
          <button type="button" onClick={onClose} className="inline-flex items-center gap-1.5 text-xs font-bold text-foreground hover:text-primary transition-colors cursor-pointer">
            <i className="ri-arrow-left-s-line text-lg" />
            <span>{$ui("Room Details")}</span>
          </button>
          
          <div className="flex items-center gap-1.5">
            {canManageRooms && onEditRoom && (
              <button
                type="button"
                onClick={() => { onClose(); onEditRoom(room); }}
                className="px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/60 border border-sky-200/80 dark:border-sky-800 text-primary dark:text-sky-300 text-xs font-bold flex items-center gap-1 hover:bg-sky-100 dark:hover:bg-sky-900/60 transition-colors cursor-pointer"
              >
                <i className="ri-edit-line text-xs" />
                <span>{$ui("Edit")}</span>
              </button>
            )}
            <button type="button" onClick={onClose} className="w-7 h-7 rounded-full bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground dark:hover:text-slate-200 transition-colors cursor-pointer">
              <i className="ri-close-line text-sm" />
            </button>
          </div>
        </div>

        <div className="px-4 space-y-4">
          <div className="relative w-full h-44 sm:h-48 rounded-2xl overflow-hidden bg-muted border border-border shadow-sm">
            {roomImg && <img src={roomImg} alt={room.name} className="w-full h-full object-cover" />}
            {room.branch_name && (
              <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-slate-950/70 backdrop-blur-xs text-white text-[10.5px] font-bold flex items-center gap-1">
                <i className="ri-building-line text-xs" /> {room.branch_name}
              </span>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-lg font-bold text-foreground tracking-tight">{room.name}</h3>
              <FloorBadge floor={floor} size="sm" isVIP={isVIP} />
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1 font-semibold"><i className="ri-user-3-line text-muted-foreground" />{" "}{$ui("Max")}{" "}{room.capacity || "—"}{" "}{$ui("ppl")}</span>
              <span>{$ui("&middot;")}</span>
              <span className="inline-flex items-center gap-1 font-semibold"><i className="ri-map-pin-2-line text-emerald-500" />{" "}{$ui("Floor")}{" "}{floor}</span>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-bold text-foreground uppercase tracking-wider">{$ui("Amenities & Equipment")}</p>
            <div className="grid grid-cols-3 gap-2">
              {amenities.map((item) => (
                <div key={item} className="p-2.5 rounded-xl bg-muted border border-border flex flex-col items-center justify-center gap-1 text-center shadow-2xs">
                  <i className={`text-base text-primary dark:text-sky-400 ${
                    item.toLowerCase().includes("wifi") ? "ri-wifi-line" :
                    item.toLowerCase().includes("tv") ? "ri-tv-line" :
                    item.toLowerCase().includes("proj") ? "ri-projector-line" :
                    item.toLowerCase().includes("mic") ? "ri-mic-line" : "ri-checkbox-circle-line"
                  }`} />
                  <span className="text-[10.5px] font-semibold text-foreground truncate w-full">{item}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2 pt-1 border-t border-border">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[10.5px] font-bold text-muted-foreground uppercase tracking-wider">{$ui("Today's Schedule (")}{roomBookings.length})</span>
              {!hasBookings ? (
                <span className="text-emerald-600 dark:text-emerald-400 font-bold text-[11px] inline-flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />{$ui("Available All Day")}</span>
              ) : (
                <span className="text-amber-600 font-bold text-[11px]">{roomBookings.length}{" "}{$ui("Booked")}</span>
              )}
            </div>

            {hasBookings ? (
              <div className="space-y-1.5">
                {roomBookings.map((b) => (
                  <div key={b.id} className="p-2.5 rounded-xl bg-muted border border-border flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold text-foreground">{b.title}</p>
                      <p className="text-[10px] text-muted-foreground">{fmtTime(b.start_time)} - {fmtTime(b.end_time)}</p>
                    </div>
                    <span className="text-[9.5px] font-bold uppercase px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">{b.status}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div onClick={() => { onClose(); onBookRoom(room); }} className="p-3 rounded-xl bg-muted border border-dashed border-border flex items-center justify-between text-xs cursor-pointer hover:border-primary transition-colors">
                <span className="text-muted-foreground">{$ui("No reservations for this date")}</span>
                <span className="text-primary dark:text-sky-400 font-bold text-[11px]">{$ui("Reserve now >")}</span>
              </div>
            )}
          </div>

          <div className="pt-2 space-y-2">
            <button type="button" onClick={() => { onClose(); onBookRoom(room); }} className="w-full py-3 px-4 bg-primary hover:bg-primary text-primary-foreground text-xs font-bold uppercase tracking-wider rounded-xl shadow-md transition-all cursor-pointer active:scale-98">{$ui("Book Now")}</button>
            <button type="button" onClick={onClose} className="w-full py-2 text-xs font-bold text-muted-foreground hover:text-foreground dark:hover:text-slate-300 transition-colors cursor-pointer">{$ui("Back to Rooms")}</button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
});
