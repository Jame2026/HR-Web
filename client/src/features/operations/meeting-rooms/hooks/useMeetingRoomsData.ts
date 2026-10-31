import { useState, useEffect, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { useAuth } from "@/context/AuthContext";
import { usePermissions } from "@/hooks/usePermissions";
import { useBranchScope } from "@/context/BranchContext";
import type { Booking } from "../types";
import { toYMD } from "../roomUtils";
import { useRoomsManagement } from "./useRoomsManagement";
import { useCurrentBookingEmployee } from "./useCurrentBookingEmployee";
import { mapTrainingCoursesToBookings } from "../trainingBookingAdapter";

export function useMeetingRoomsData(selectedDate: string) {
  const { user } = useAuth();
  const { role, isAdmin } = usePermissions();
  const {
    isSuperAdmin,
    isBranchAdmin,
    effectiveBranchId,
    effectiveBranchName,
    userBranchId,
    userBranchName,
    targetBranch,
    isPartnerBranchBlocked,
    visibleBranches,
    branches,
    isHrDivision,
  } = useBranchScope();

  const isHrDivisionBranch =
    /hr\s*division/i.test(effectiveBranchName || "") ||
    Boolean(
      userBranchName &&
        /hr\s*division/i.test(userBranchName) &&
        (!effectiveBranchId || effectiveBranchId === userBranchId)
    );
  const isAllBranches = !effectiveBranchId || effectiveBranchId === "all";
  const canViewCrossBranch = Boolean(isSuperAdmin || isAdmin || isHrDivision || isAllBranches || isHrDivisionBranch);

  const canApprove = Boolean(
    (isAdmin ||
      isSuperAdmin ||
      isBranchAdmin ||
      canViewCrossBranch ||
      role?.name === "Super Admin" ||
      /branch\s*admin|bu\s*.*admin|bu\s*ceo/i.test(role?.name || "") ||
      role?.name === "Admin" ||
      role?.name === "HR Manager" ||
      role?.meeting_rooms_approve) &&
      !isPartnerBranchBlocked
  );

  const { rooms, loadRooms, deleteRoom } = useRoomsManagement({
    isPartnerBranchBlocked,
    targetBranch,
    canViewCrossBranch,
  });

  const { employeeId, currentEmployee } = useCurrentBookingEmployee(
    user?.email,
    isPartnerBranchBlocked,
    targetBranch
  );

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  // Load Bookings
  const loadBookings = useCallback(async () => {
    if (isPartnerBranchBlocked) {
      setBookings([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const d = new Date(`${selectedDate}T00:00:00`);
    const from = toYMD(new Date(d.getFullYear(), d.getMonth() - 1, 1));
    const to = toYMD(new Date(d.getFullYear(), d.getMonth() + 2, 0));

    let data: any[];
    let dbRooms: any[];
    let trainingData: any[];
    try {
      const branchQuery = !canViewCrossBranch && targetBranch ? `&branchId=${encodeURIComponent(targetBranch)}` : "";
      const result = await api.get<{ bookings: any[]; rooms: any[]; training_courses: any[] }>(
        `/hr/meeting-rooms/bookings?from=${from}&to=${to}${branchQuery}`,
      );
      data = result.bookings;
      dbRooms = result.rooms;
      trainingData = result.training_courses;
    } catch {
      setBookings([]);
      setLoading(false);
      return;
    }

    const roomsList = (dbRooms && dbRooms.length > 0 ? dbRooms : rooms).filter((r: any) => {
      if (canViewCrossBranch || !targetBranch) return true;
      return !r.branch_id || r.branch_id === targetBranch;
    });
    const validRoomIds = new Set(roomsList.map((r: any) => r.id));

    {
      const filtered = data.filter((b: any) => validRoomIds.has(b.room_id));
      const normalized = filtered.map((b: any) => ({
        ...b,
        status: b.status || "approved",
        attendees_count: b.attendees_count || 1,
        special_requirements: b.special_requirements || "None",
        refreshments: b.refreshments || "None",
      }));

      const trainingBookings = mapTrainingCoursesToBookings({
        trainingData,
        roomsList,
        from,
        to,
        canViewCrossBranch,
        targetBranch,
        existingBookings: data,
      });

      setBookings([...normalized, ...trainingBookings]);
    }
    setLoading(false);
  }, [selectedDate, isPartnerBranchBlocked, targetBranch, rooms, canViewCrossBranch]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  // Poll through the authenticated API instead of opening a browser Supabase channel.
  useEffect(() => {
    const interval = window.setInterval(() => void loadBookings(), 30_000);
    return () => window.clearInterval(interval);
  }, [loadBookings]);

  return {
    user,
    role,
    isAdmin,
    isSuperAdmin,
    isHrDivision,
    isHrDivisionScope: canViewCrossBranch,
    canViewCrossBranch,
    isPartnerBranchBlocked,
    userBranchId,
    userBranchName,
    effectiveBranchName,
    targetBranch,
    branches,
    visibleBranches,
    canApprove,
    rooms,
    bookings,
    employeeId,
    currentEmployee,
    loading,
    loadBookings,
    loadRooms,
    deleteRoom,
  };
}
