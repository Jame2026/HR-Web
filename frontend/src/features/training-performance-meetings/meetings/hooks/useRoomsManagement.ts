import { useState, useCallback, useEffect } from "react";
import { api } from "@/shared/lib/apiClient";
import type { MeetingRoom } from "../types";

export interface RoomPermissions {
  canManageRooms: boolean;
  canApprove: boolean;
  canCompanyWide: boolean;
  branchId: string | null;
}

const NO_PERMISSIONS: RoomPermissions = { canManageRooms: false, canApprove: false, canCompanyWide: false, branchId: null };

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

  /** True once rooms have loaded successfully at least once. */
  const [roomsLoaded, setRoomsLoaded] = useState(false);
  const [roomsError, setRoomsError] = useState(false);
  const [permissions, setPermissions] = useState<RoomPermissions>(NO_PERMISSIONS);

  const loadPermissions = useCallback(async () => {
    if (isPartnerBranchBlocked) return;
    try {
      setPermissions(await api.get<RoomPermissions>("/meetings-training/meeting-rooms/permissions"));
    } catch {
      setPermissions(NO_PERMISSIONS);
    }
  }, [isPartnerBranchBlocked]);

  useEffect(() => { void loadPermissions(); }, [loadPermissions]);

  const loadRooms = useCallback(async () => {
    if (isPartnerBranchBlocked) {
      setRooms([]);
      setRoomsLoaded(true);
      return;
    }

    let data: any[];
    try {
      const query = canViewCrossBranch || !targetBranch ? "" : `?branchId=${encodeURIComponent(targetBranch)}`;
      data = await api.get<any[]>(`/meetings-training/meeting-rooms/rooms${query}`);
    } catch {
      setRoomsError(true);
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
    setRoomsLoaded(true);
    setRoomsError(false);
  }, [isPartnerBranchBlocked, targetBranch, canViewCrossBranch]);

  const retryRooms = useCallback(() => {
    setRoomsError(false);
    void loadPermissions();
    void loadRooms();
  }, [loadPermissions, loadRooms]);

  useEffect(() => {
    loadRooms();
    const interval = window.setInterval(() => void loadRooms(), 30_000);
    return () => window.clearInterval(interval);
  }, [loadRooms]);

  return {
    rooms,
    loadRooms,
    roomsLoaded,
    // A failed background refresh keeps the rooms already on screen.
    roomsError: roomsError && !roomsLoaded,
    retryRooms,
    permissions,
  };
}
