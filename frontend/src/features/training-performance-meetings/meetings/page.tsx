import { useState } from "react";
import { MeetingRoomsHeader } from "./components/MeetingRoomsHeader";
import { DayToolbar } from "./components/day";
import { DayView } from "./components/DayView";
import { BookRoomModal } from "./components/book/BookRoomModal";
import type { BookRoomInitial, BookRoomResult } from "./components/book/bookRoomModel";
import { MonthViewContent } from "./components/month/MonthViewContent";
import { PendingBookingsQueue } from "./components/PendingBookingsQueue";
import { RoomsCardsViewContent } from "./components/cards/RoomsCardsViewContent";
import { MeetingRoomsModalsContainer } from "./components/modals/MeetingRoomsModalsContainer";
import { PartnerBranchPrivacyShield } from "@/components/PartnerBranchPrivacyShield";
import { DeleteRoomDialog } from "./components/DeleteRoomDialog";
import { NoRoomsState, RoomsLoadError } from "./components/RoomsStates";
import { useMeetingRooms } from "./hooks/useMeetingRooms";
import { useMeetingSchedule } from "./hooks/useMeetingSchedule";
import PageLoadingSkeleton from "@/components/PageLoadingSkeleton";
import type { Booking, MeetingRoom } from "./types";
import { toYMD } from "./roomUtils";
import { FloatingAlert } from "@/components/alerts";
import { useUiText } from "@/hooks/useUiText";

export default function MeetingRoomsPage() {
  const $ui = useUiText();
  const m = useMeetingRooms();
  const hours = useMeetingSchedule();
  const { params, setParams } = m;
  const [createRoomOpen, setCreateRoomOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<MeetingRoom | null>(null);
  const [deletingRoom, setDeletingRoom] = useState<MeetingRoom | null>(null);
  const [selectedRoomDetails, setSelectedRoomDetails] = useState<MeetingRoom | null>(null);
  const [booking, setBooking] = useState<{ initial: BookRoomInitial; editing?: Booking } | null>(null);

  if (!m.roomsLoaded && !m.roomsError && !m.isPartnerBranchBlocked) {
    return <PageLoadingSkeleton />;
  }

  if (m.isPartnerBranchBlocked) {
    return (
      <div className="w-full min-h-screen bg-muted p-3 sm:p-4 lg:p-5 space-y-6">
        <PartnerBranchPrivacyShield moduleName="Meeting Rooms & Reservations" userBranchName={m.userBranchName} hasNoBranch={!m.userBranchId} />
      </div>
    );
  }

  const noRooms = m.roomsLoaded && m.rooms.length === 0;
  const addRoom = m.canManageRooms ? () => setCreateRoomOpen(true) : undefined;

  // Branch and floor values from the URL only count when they exist among the rooms.
  const branches = (m.branches ?? []).filter((b) => m.rooms.some((r) => r.branch_id === b.id));
  const floors = [...new Set(m.rooms.map((r) => r.floor))].sort((a, b) => a - b);
  const branch = branches.some((b) => b.id === params.branch) ? params.branch : "";
  const floor = params.floor !== null && floors.includes(params.floor) ? params.floor : null;
  const rooms = m.rooms.filter((r) => (!branch || r.branch_id === branch) && (floor === null || r.floor === floor));
  const dateBookings = m.bookings.filter((b) => b.date === params.date && b.status !== "cancelled" && b.status !== "rejected");
  // Approvers also get the queue of every date, so count all of it for them.
  const pendingCount = (m.canApprove ? m.bookings : dateBookings).filter((b) => b.status === "pending").length;
  const clearFilters = () => setParams({ branch: "", floor: null, filter: "all", search: "" });
  const setDate = (date: string) => setParams({ date });

  const book = (initial: BookRoomInitial = {}) => setBooking({ initial: { date: params.date, ...initial } });
  const editBooking = (target: Booking) => {
    if (!m.isOwnBooking(target)) return m.showToast("error", $ui("You can only edit your own reservations."));
    if (target.status !== "pending") return m.showToast("error", $ui("Approved reservations cannot be edited."));
    m.setSelectedBooking(null);
    setBooking({ initial: {}, editing: target });
  };
  const closeBooking = (result: BookRoomResult | null) => {
    setBooking(null);
    if (!result) return;
    m.showToast("success", $ui("Request sent for approval"));
    void m.loadBookings();
  };

  return (
    <div className="w-full max-w-full overflow-x-hidden min-h-screen bg-muted p-3 sm:p-4 lg:p-5 space-y-4 sm:space-y-6">
      {m.toast && <FloatingAlert variant={m.toast.type} message={m.toast.message} />}

      <MeetingRoomsHeader
        view={params.view}
        onView={(view) => setParams({ view })}
        bookings={m.bookings}
        rooms={m.rooms}
        selectedDate={params.date}
        onOpenBookModal={() => book()}
        onCreateRoom={addRoom}
        hideControls={noRooms || m.roomsError}
      />

      {m.roomsError ? (
        <RoomsLoadError message="Could not load meeting rooms." onRetry={m.retryRooms} />
      ) : noRooms ? (
        <NoRoomsState onAddRoom={addRoom} />
      ) : (
        <>
          {m.bookingsError && <RoomsLoadError message="Could not load bookings." onRetry={() => void m.loadBookings()} />}

          {params.view !== "month" && (
            <DayToolbar
              date={params.date}
              onDate={setDate}
              timezone={hours.timezone}
              filter={params.filter}
              onFilter={(filter) => setParams({ filter })}
              pendingCount={pendingCount}
              branch={branch}
              onBranch={(value) => setParams({ branch: value })}
              branches={branches}
              floor={floor}
              onFloor={(value) => setParams({ floor: value })}
              floors={floors}
              search={params.search}
              onSearch={(search) => setParams({ search })}
            />
          )}

          {params.view === "day" && (
            <>
              <DayView
                params={params}
                rooms={rooms}
                bookings={dateBookings}
                hours={hours}
                myEmployeeId={m.employeeId}
                onSlot={(room, start) => book({ roomId: room.id, start })}
                onBooking={m.setSelectedBooking}
                onClearFilters={clearFilters}
              />
              {params.filter === "pending" && m.canApprove && (
                <PendingBookingsQueue
                  bookings={m.bookings}
                  rooms={m.rooms}
                  onSelectBooking={m.setSelectedBooking}
                  onJumpToBookingDate={(date) => setParams({ date, filter: "all" })}
                  canApprove
                />
              )}
            </>
          )}

          {params.view === "rooms" && (
            <RoomsCardsViewContent
              rooms={rooms}
              bookings={dateBookings.filter((b) =>
                (params.filter !== "pending" || b.status === "pending") && (params.filter !== "mine" || m.isOwnBooking(b)))}
              onOpenBookModal={(room) => book({ roomId: room?.id })}
              onSelectBooking={m.setSelectedBooking}
              canManageRooms={m.canManageRooms}
              onDeleteRoom={(roomId) => setDeletingRoom(m.rooms.find((r) => r.id === roomId) ?? null)}
              onEditRoom={setEditingRoom}
              onSelectRoomDetails={setSelectedRoomDetails}
              onCreateRoom={() => setCreateRoomOpen(true)}
              onResetFilters={clearFilters}
              totalRoomsCount={m.rooms.length}
            />
          )}

          {params.view === "month" && (
            <MonthViewContent
              selectedDate={params.date}
              setSelectedDate={setDate}
              onShiftMonth={(delta) => {
                const d = new Date(`${params.date}T00:00:00`);
                d.setMonth(d.getMonth() + delta, 1);
                setDate(toYMD(d));
              }}
              onJumpToToday={() => setDate(toYMD(new Date()))}
              bookings={m.bookings}
              rooms={m.rooms}
              onSelectBooking={m.setSelectedBooking}
              onOpenBookModal={() => book()}
              onViewAll={() => setParams({ view: "day" })}
            />
          )}
        </>
      )}

      {booking && (
        <BookRoomModal
          rooms={m.rooms}
          bookings={m.bookings}
          initial={booking.initial}
          editing={booking.editing}
          timezone={hours.timezone}
          onClose={closeBooking}
        />
      )}

      {deletingRoom && (
        <DeleteRoomDialog
          room={deletingRoom}
          onClose={() => setDeletingRoom(null)}
          onRemoved={(message) => {
            setDeletingRoom(null);
            m.showToast("success", message);
            void m.loadRooms();
            void m.loadBookings();
          }}
        />
      )}

      <MeetingRoomsModalsContainer
        {...m}
        onBookRoom={(room) => book({ roomId: room.id })}
        onEditBooking={editBooking}
        createRoomOpen={createRoomOpen}
        setCreateRoomOpen={setCreateRoomOpen}
        editingRoom={editingRoom}
        setEditingRoom={setEditingRoom}
        selectedRoomDetails={selectedRoomDetails}
        setSelectedRoomDetails={setSelectedRoomDetails}
      />
    </div>
  );
}
