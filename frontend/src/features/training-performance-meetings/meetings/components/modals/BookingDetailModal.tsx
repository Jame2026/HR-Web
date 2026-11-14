import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { useTrainingLearners } from "./useTrainingLearners";
import type { MeetingRoom, Booking } from "../../types";
import { FloorBadge } from "../FloorBadge";
import { getRoomFloor, fmtTime, formatDateDisplay } from "../../roomUtils";
import { BookingDetailActionButtons } from "./BookingDetailActionButtons";

interface BookingDetailModalProps {
  booking: Booking | null;
  rooms: MeetingRoom[];
  onClose: () => void;
  employeeId: string;
  userEmail?: string | null;
  canApprove: boolean;
  onOpenEditModal: (b: Booking) => void;
  onCancelOwnBooking: (b: Booking) => void;
  onOpenApprovalModal: (b: Booking) => void;
  onOpenReasonModal: (b: Booking, action: "reject" | "cancel") => void;
}

export const BookingDetailModal = memo(function BookingDetailModal({
  booking,
  rooms,
  onClose,
  employeeId,
  userEmail,
  canApprove,
  onOpenEditModal,
  onCancelOwnBooking,
  onOpenApprovalModal,
  onOpenReasonModal,
}: BookingDetailModalProps) {
  const $ui = useAppUiText();
  const trainingLearners = useTrainingLearners(booking);

  if (!booking) return null;

  const targetRoom = rooms.find((r) => r.id === booking.room_id);
  const roomFloor = getRoomFloor(targetRoom);
  const isVIP = roomFloor === 5;

  const isCreator =
    booking.booked_by === employeeId ||
    (Boolean(userEmail) && booking.employees?.email === userEmail);
  const isPending = booking.status === "pending";
  const isApproved = booking.status === "approved";

  const rawReqs = (booking.special_requirements || "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s && s.toLowerCase() !== "none");

  const rawRef = (booking.refreshments || "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s && s.toLowerCase() !== "none");

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-white rounded-3xl p-6 sm:p-7 shadow-2xl animate-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto space-y-4 text-xs">
        {/* Header */}
        <div className="flex items-start justify-between pb-3 border-b border-border">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">{$ui("Reservation Details")}</span>
              <span
                className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full capitalize ${
                  isApproved
                    ? "bg-emerald-100 text-emerald-800"
                    : isPending
                    ? "bg-amber-100 text-amber-800"
                    : "bg-rose-100 text-rose-800"
                }`}
              >
                {booking.status}
              </span>
            </div>
            <h3 className="text-lg font-black text-foreground mt-1">{booking.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl hover:bg-accent flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <div className="space-y-3.5">
          {/* Room / Workplace Card */}
          <div className="flex items-center justify-between p-3.5 bg-muted rounded-2xl border border-border">
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center text-white text-base shadow-xs"
                style={{ backgroundColor: targetRoom?.color || "#253C7D" }}
              >
                <i className="ri-door-open-line" />
              </div>
              <div>
                <p className="font-extrabold text-xs text-foreground">{targetRoom?.name || $ui("Meeting Room")}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Floor")}{" "}{roomFloor}{" "}{$ui("Workspace")}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <FloorBadge floor={roomFloor} size="sm" isVIP={isVIP} />
              <span className="text-[11px] font-bold text-muted-foreground bg-white px-2 py-1 rounded-lg border border-border">{$ui("Max")}{targetRoom?.capacity || "—"}{$ui("ppl")}</span>
            </div>
          </div>

          {/* Organizer Card */}
          <div className="flex items-center gap-3 p-3 bg-muted rounded-2xl border border-border">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-[#1a2b5a] text-white font-black text-xs flex items-center justify-center shrink-0 shadow-xs">
              {booking.employees?.first_name?.[0]}
              {booking.employees?.last_name?.[0]}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between">
                <p className="font-extrabold text-xs text-foreground truncate">
                  {booking.employees?.last_name} {booking.employees?.first_name}
                </p>
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">{$ui("Organizer")}</span>
              </div>
              <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                {booking.employees?.role || $ui("Staff")}{" "}{$ui("&middot;")}{" "}{booking.employees?.department || $ui("General")}
              </p>
            </div>
          </div>

          {/* Date & Time + Attendees Grid */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 bg-muted rounded-2xl border border-border space-y-1">
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <i className="ri-calendar-line text-xs" />
                <span className="text-[10px] font-bold uppercase tracking-wider">{$ui("Date & Time")}</span>
              </div>
              <p className="font-extrabold text-foreground text-xs">{$ui(formatDateDisplay(booking.date))}</p>
              <p className="text-[11px] font-semibold text-primary flex items-center gap-1">
                <i className="ri-time-line text-xs" />
                <span>{$ui(fmtTime(booking.start_time))}{" "}{$ui("&rarr;")}{" "}{$ui(fmtTime(booking.end_time))}</span>
              </p>
            </div>

            <div className="p-3 bg-muted rounded-2xl border border-border space-y-1">
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <i className="ri-group-line text-xs" />
                <span className="text-[10px] font-bold uppercase tracking-wider">{$ui("Attendees")}</span>
              </div>
              <p className="font-extrabold text-foreground text-xs">{booking.attendees_count || 1}{" "}{$ui("people")}</p>
              <p className="text-[11px] text-muted-foreground">{$ui("Seating Limit:")}{" "}{targetRoom?.capacity || "—"}{" "}{$ui("seats")}</p>
            </div>
          </div>

          {/* Training Enrolled Employees */}
          {trainingLearners.length > 0 && (
            <div className="p-3.5 bg-blue-50/60 rounded-2xl border border-blue-100/70 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-primary">
                  <i className="ri-group-line text-xs" />
                  <span className="text-[10px] font-bold uppercase tracking-wider">{$ui("Enrolled Staff Joining (")}{trainingLearners.length})
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                {trainingLearners.map((emp) => (
                  <span
                    key={emp.id}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white border border-blue-200/80 text-[11px] font-bold text-foreground shadow-2xs"
                  >
                    <i className="ri-user-line text-primary text-xs" />
                    <span>{emp.name}</span>
                    <span className="text-[9px] font-normal text-muted-foreground">({emp.dept})</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Requested Equipment */}
          {rawReqs.length > 0 && (
            <div className="p-3.5 bg-muted rounded-2xl border border-border space-y-2">
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <i className="ri-tools-line text-xs" />
                <span className="text-[10px] font-bold uppercase tracking-wider">{$ui("Requested Equipment")}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {rawReqs.map((req) => (
                  <span
                    key={req}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white border border-border text-xs font-semibold text-foreground shadow-2xs"
                  >
                    <i className="ri-checkbox-circle-fill text-primary text-xs" />
                    <span>{req}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Refreshments */}
          {rawRef.length > 0 && (
            <div className="p-3.5 bg-muted rounded-2xl border border-border space-y-2">
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <i className="ri-cup-line text-xs" />
                <span className="text-[10px] font-bold uppercase tracking-wider">{$ui("Refreshments & Catering")}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {rawRef.map((ref) => (
                  <span
                    key={ref}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white border border-border text-xs font-semibold text-foreground shadow-2xs"
                  >
                    <i className="ri-cup-fill text-amber-600 text-xs" />
                    <span>{ref}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Rejection / Cancellation Reason */}
          {booking.rejection_reason && (
            <div className="p-3.5 bg-rose-50/80 rounded-2xl border border-rose-200 text-rose-900 space-y-1">
              <div className="flex items-center gap-1.5 text-rose-700">
                <i className="ri-error-warning-line text-xs" />
                <span className="text-[10px] font-bold uppercase tracking-wider">{$ui("Manager Notes / Reason")}</span>
              </div>
              <p className="font-semibold text-xs text-rose-800">{booking.rejection_reason}</p>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <BookingDetailActionButtons
          booking={booking}
          isCreator={isCreator}
          isPending={isPending}
          isApproved={isApproved}
          canApprove={canApprove}
          onOpenEditModal={onOpenEditModal}
          onCancelOwnBooking={onCancelOwnBooking}
          onOpenApprovalModal={onOpenApprovalModal}
          onOpenReasonModal={onOpenReasonModal}
        />
      </div>
    </div>
  );
});
