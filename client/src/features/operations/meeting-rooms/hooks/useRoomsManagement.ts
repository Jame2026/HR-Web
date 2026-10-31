import { useState, useCallback, useEffect } from "react";
import { api } from "@/shared/lib/apiClient";
import type { MeetingRoom } from "../types";
import { ROOM_FLOORS, ROOM_AMENITIES, DEFAULT_AMENITIES } from "../constants";

interface UseRoomsManagementParams {
  isPartnerBranchBlocked: boolean;
  targetBranch: string;
  canViewCrossBranch: boolean;
}

export function useRoomsManagement({
  isPartnerBranchBlocked,
  targetBranch,
  canViewCrossBranch,
}: UseRoomsManagementParams) {
  const [rooms, setRooms] = useState<MeetingRoom[]>([]);

  const loadRooms = useCallback(async () => {
    if (isPartnerBranchBlocked) {
      setRooms([]);
      return;
    }

    let data: any[];
    try {
      const query = canViewCrossBranch || !targetBranch ? "" : `?branchId=${encodeURIComponent(targetBranch)}`;
      data = await api.get<any[]>(`/hr/meeting-rooms/rooms${query}`);
    } catch {
      return;
    }

    // Rooms belonging to this branch or shared company rooms (branch_id null),
    // or all rooms when in cross-branch / Admin scope
    const roomsToEnrich = data.filter((r: any) => {
      if (canViewCrossBranch || !targetBranch) {
        return true;
      }
      return !r.branch_id || r.branch_id === targetBranch;
    });

    const enrichedRooms: MeetingRoom[] = roomsToEnrich.map((r: any) => {
      const floor = r.floor || ROOM_FLOORS[r.name] || (r.name.toLowerCase().includes("vip") ? 5 : 3);
      const amenities = Array.isArray(r.amenities) && r.amenities.length > 0
        ? r.amenities
        : ROOM_AMENITIES[r.name] || DEFAULT_AMENITIES;

      return {
        ...r,
        floor,
        amenities,
        branch_name: r.branches?.name,
      };
    });

    setRooms(enrichedRooms);
  }, [isPartnerBranchBlocked, targetBranch, canViewCrossBranch]);

  const deleteRoom = useCallback(
    async (roomId: string, roomName: string) => {
      if (!confirm(`Are you sure you want to remove room "${roomName}"?`)) return false;
      try {
        await api.delete(`/hr/meeting-rooms/rooms/${encodeURIComponent(roomId)}`);
        await loadRooms();
        return true;
      } catch (err: any) {
        console.error("Failed to delete room:", err);
        return false;
      }
    },
    [loadRooms]
  );

  const updateRoom = useCallback(
    async (roomId: string, updates: Record<string, any>) => {
      try {
        await api.patch(`/hr/meeting-rooms/rooms/${encodeURIComponent(roomId)}`, updates);
        await loadRooms();
        return true;
      } catch (err: any) {
        console.error("Failed to update room:", err);
        return false;
      }
    },
    [loadRooms]
  );

  useEffect(() => {
    loadRooms();
    const interval = window.setInterval(() => void loadRooms(), 30_000);
    return () => window.clearInterval(interval);
  }, [loadRooms]);

  return {
    rooms,
    loadRooms,
    deleteRoom,
    updateRoom,
  };
}
