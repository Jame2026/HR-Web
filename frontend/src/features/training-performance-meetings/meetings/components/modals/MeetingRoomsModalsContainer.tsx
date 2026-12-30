import { memo } from "react";
import { BookingDetailModal } from "./BookingDetailModal";
import { ApprovalReviewModal } from "./ApprovalReviewModal";
import { CancellationReasonModal } from "./CancellationReasonModal";
import { RoomFormModal } from "../room-form/RoomFormModal";
import { RoomDetailsModal } from "./RoomDetailsModal";
import type { MeetingRoom, Booking, ReasonModalState, ApprovalModalState, BookingEmployee } from "../../types";

interface ModalsContainerProps {
  rooms: MeetingRoom[];
  onBookRoom: (room: MeetingRoom) => void;
  selectedBooking: Booking | null;
  setSelectedBooking: (b: Booking | null) => void;
  employeeId: string;
  userEmail?: string | null;
  canApprove: boolean;
  onEditBooking: (b: Booking) => void;
  handleCancelOwnBooking: (b: Booking) => Promise<void>;
  approvalModal: ApprovalModalState;
  setApprovalModal: React.Dispatch<React.SetStateAction<ApprovalModalState>>;
  reasonModal: ReasonModalState;
  setReasonModal: React.Dispatch<React.SetStateAction<ReasonModalState>>;
  currentEmployee: BookingEmployee | null;
  roleName?: string;
  loadBookings: () => Promise<void>;
  loadRooms: () => Promise<void>;
  showToast: (type: "success" | "error" | "info", message: string) => void;
  createRoomOpen: boolean;
  setCreateRoomOpen: (val: boolean) => void;
  editingRoom?: MeetingRoom | null;
  setEditingRoom?: (room: MeetingRoom | null) => void;
  canManageRooms: boolean;
  canCompanyWide: boolean;
  permissionBranchId: string | null;
  targetBranch?: string | null;
  branches?: any[];
  visibleBranches?: any[];
  selectedRoomDetails?: MeetingRoom | null;
  setSelectedRoomDetails?: (room: MeetingRoom | null) => void;
  bookings?: Booking[];
}

export const MeetingRoomsModalsContainer = memo(function MeetingRoomsModalsContainer(p: ModalsContainerProps) {
  const closeRoomForm = (saved: boolean) => {
    p.setCreateRoomOpen(false);
    p.setEditingRoom?.(null);
    if (saved) void p.loadRooms();
  };

  return (
    <>
      <RoomDetailsModal
        room={p.selectedRoomDetails || null}
        bookings={p.bookings || []}
        canManageRooms={p.canManageRooms}
        onEditRoom={(r) => {
          p.setSelectedRoomDetails && p.setSelectedRoomDetails(null);
          p.setEditingRoom && p.setEditingRoom(r);
        }}
        onClose={() => p.setSelectedRoomDetails && p.setSelectedRoomDetails(null)}
        onBookRoom={(r) => {
          p.setSelectedRoomDetails && p.setSelectedRoomDetails(null);
          p.onBookRoom(r);
        }}
      />

      <BookingDetailModal
        booking={p.selectedBooking}
        rooms={p.rooms}
        onClose={() => p.setSelectedBooking(null)}
        employeeId={p.employeeId}
        userEmail={p.userEmail}
        canApprove={p.canApprove}
        onOpenEditModal={p.onEditBooking}
        onCancelOwnBooking={p.handleCancelOwnBooking}
        onOpenApprovalModal={(b) => {
          p.setSelectedBooking(null);
          p.setApprovalModal({ isOpen: true, booking: b, approvedReqs: [], declinedReqs: [], approvedRef: [], declinedRef: [], notes: "" });
        }}
        onOpenReasonModal={(b, action) => {
          p.setSelectedBooking(null);
          p.setReasonModal({ isOpen: true, booking: b, action, reason: "" });
        }}
      />

      <ApprovalReviewModal
        approvalModal={p.approvalModal}
        onClose={() => p.setApprovalModal((prev) => ({ ...prev, isOpen: false, booking: null }))}
        rooms={p.rooms}
        currentEmployee={p.currentEmployee}
        roleName={p.roleName}
        loadBookings={p.loadBookings}
        showToast={p.showToast}
      />

      <CancellationReasonModal
        reasonModal={p.reasonModal}
        setReasonModal={p.setReasonModal}
        onClose={() => p.setReasonModal((prev) => ({ ...prev, isOpen: false, booking: null }))}
        rooms={p.rooms}
        currentEmployee={p.currentEmployee}
        roleName={p.roleName}
        loadBookings={p.loadBookings}
        showToast={p.showToast}
      />

      {p.canManageRooms && (p.createRoomOpen || p.editingRoom) && (
        <RoomFormModal
          room={p.editingRoom || null}
          branches={p.branches || p.visibleBranches || []}
          canCompanyWide={p.canCompanyWide}
          defaultBranch={p.targetBranch || p.permissionBranchId || ""}
          onClose={closeRoomForm}
        />
      )}
    </>
  );
});
