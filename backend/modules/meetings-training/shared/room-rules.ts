/** Who may book a room. `branch_id` is where the room is; `booking_scope` is who may use it. Pure functions. */
import { ConflictError, ForbiddenError } from '../../../utils/http-error.js';

export interface ScopedRoom {
  branch_id: string | null;
  booking_scope: string;
  deactivated_at?: Date | null;
}

/** `branchId` null means a company-wide caller. */
export function roomBookableBy(room: ScopedRoom, branchId: string | null) {
  return !branchId || room.booking_scope === 'company' || room.branch_id === branchId;
}

export function bookableRoomsWhere(branchId: string | null) {
  return branchId ? { OR: [{ booking_scope: 'company' }, { branch_id: branchId }] } : {};
}

export function assertRoomBookable(room: ScopedRoom, branchId: string | null) {
  if (room.deactivated_at) throw new ConflictError('This room is no longer in use');
  if (!roomBookableBy(room, branchId)) throw new ForbiddenError('This room is only for its own branch');
}

/** Until the room form asks who can book, a room with a branch stays limited to it. */
export const scopeForBranch = (branchId: string | null) => (branchId ? 'branch' : 'company');
