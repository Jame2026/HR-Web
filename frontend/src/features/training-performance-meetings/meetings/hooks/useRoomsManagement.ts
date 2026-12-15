import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback, useEffect } from "react";
import { api } from "@/shared/lib/apiClient";
import type { MeetingRoom } from "../types";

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
      data = await api.get<any[]>(`/meetings-training/meeting-rooms/rooms${query}`);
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

    const enrichedRooms: MeetingRoom[] = roomsToEnrich.map((r: any) => ({
      ...r,
      amenities: Array.isArray(r.amenities) ? r.amenities : [],
      branch_name: r.branches?.name,
    }));

    setRooms(enrichedRooms);
  }, [isPartnerBranchBlocked, targetBranch, canViewCrossBranch]);

  const deleteRoom = useCallback(
    async (roomId: string, roomName: string) => {
      if (!await confirmAction(appUiText("Are you sure you want to remove room \"{{value0}}\"?", { value0: (roomName) }))) return false;
      try {
        await api.delete(`/meetings-training/meeting-rooms/rooms/${encodeURIComponent(roomId)}`);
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
        await api.put(`/meetings-training/meeting-rooms/rooms/${encodeURIComponent(roomId)}`, updates);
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
