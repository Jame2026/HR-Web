import type { Prisma } from '@prisma/client';
import { prisma } from '../../../../config/database.js';
import { logger } from '../../../../config/logger.js';
import { assertRecordAccess, type ModuleAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { storageService } from '../../../../shared/storage/storage.service.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../../../utils/http-error.js';
import type { RoomInput, RoomPatch } from '../../shared/booking-helpers.js';
import { timeDate, timeInPhnomPenh, todayInPhnomPenh } from '../../shared/booking-helpers.js';
import { bookableRoomsWhere, scopeForBranch } from '../../shared/room-rules.js';
import { discardImage, resolveImageUrl, storeImage, type ImageStorage, type ImageUrlResolver } from '../../shared/stored-image.js';
import { notifyCancelledBookers, type CancelledBooking } from './meeting-room-notices.js';

export type RoomCaller = ModuleAccess & { canManage: boolean };
export type RoomAudit = (roomId: string, action: string, description: string, branchId: string | null) => Prisma.audit_logsCreateInput | Record<string, unknown>;

const PHOTO_PREFIX = 'public/meeting-rooms/';
const OPEN_STATUSES = ['pending', 'approved'];
const ROOM_SELECT = { id: true, name: true, capacity: true, floor: true, color: true, branch_id: true, booking_scope: true,
  amenities: true, image_url: true, branches: { select: { id: true, name: true } } } as const;

interface Dependencies {
  db?: any;
  storage?: ImageStorage;
  notify?: (bookings: CancelledBooking[], room: { name: string; branch_id: string | null }) => Promise<void>;
  resolveUrl?: ImageUrlResolver;
  now?: () => Date;
}

/** A branch manager may keep a company-wide room as it is, but only a company-wide caller may make one. */
function assertScope(caller: RoomCaller, scope: string, current: string | null, branchId: string | null) {
  if (scope === 'company' && current !== 'company' && !caller.global) throw new ForbiddenError('Only company-wide managers can open a room to the whole company');
  if (scope === 'branch' && !branchId) throw new ValidationError('A branch-only room needs a branch');
}

export function createMeetingRoomAdminService({ db = prisma, storage = storageService, notify = notifyCancelledBookers,
  resolveUrl = resolveImageUrl, now = () => new Date() }: Dependencies = {}) {
  const view = async (room: any, origin?: string) => ({ ...room, image_url: await resolveUrl(room.image_url, origin) });
  const read = async (id: string, origin?: string) => view(await db.meeting_rooms.findFirst({ where: { id }, select: ROOM_SELECT }), origin);
  const assertManager = (caller: RoomCaller) => {
    if (!caller.canManage) throw new ForbiddenError('Meeting room management permission is required');
  };
  const assertBranch = (caller: RoomCaller, branchId: string | null) => assertRecordAccess(caller, { branchId }, { allowOwn: false });

  async function manageable(caller: RoomCaller, id: string) {
    assertManager(caller);
    const room = await db.meeting_rooms.findFirst({ where: { id, deleted_at: null }, select: ROOM_SELECT });
    if (!room) throw new NotFoundError('Meeting room not found');
    assertBranch(caller, room.branch_id);
    return room;
  }

  /** Pending or approved bookings that have not started yet, by the Phnom Penh clock. */
  function futureBookings(roomId: string) {
    const at = now();
    const today = new Date(`${todayInPhnomPenh(at)}T00:00:00.000Z`);
    return { room_id: roomId, deleted_at: null, status: { in: OPEN_STATUSES },
      OR: [{ date: { gt: today } }, { date: today, start_time: { gt: timeDate(timeInPhnomPenh(at)) } }] };
  }

  async function savePhoto(id: string, key: string | null, audit: RoomAudit, branchId: string | null, description: string) {
    await db.$transaction(async (tx: any) => {
      await tx.meeting_rooms.update({ where: { id }, data: { image_url: key } });
      await tx.audit_logs.create({ data: audit(id, 'updated', description, branchId) });
    });
  }

  return {
    async list(branchId: string | null, origin?: string) {
      const rows = await db.meeting_rooms.findMany({
        where: { deleted_at: null, deactivated_at: null, ...bookableRoomsWhere(branchId) },
        select: ROOM_SELECT, orderBy: [{ capacity: 'asc' }, { name: 'asc' }],
      });
      return Promise.all(rows.map((row: any) => view(row, origin)));
    },

    async create(caller: RoomCaller, input: RoomInput, audit: RoomAudit, origin?: string) {
      assertManager(caller);
      assertBranch(caller, input.branch_id);
      const scope = input.booking_scope ?? scopeForBranch(input.branch_id);
      assertScope(caller, scope, null, input.branch_id);
      const id = await db.$transaction(async (tx: any) => {
        const created = await tx.meeting_rooms.create({ data: { ...input, booking_scope: scope }, select: { id: true } });
        await tx.audit_logs.create({ data: audit(created.id, 'created', `Created meeting room ${input.name}`, input.branch_id) });
        return created.id;
      });
      return read(id, origin);
    },

    async update(caller: RoomCaller, id: string, input: RoomPatch, audit: RoomAudit, origin?: string) {
      const room = await manageable(caller, id);
      if (input.branch_id !== undefined) assertBranch(caller, input.branch_id);
      const branchId = input.branch_id ?? room.branch_id;
      // Without an explicit choice the scope follows a branch change and is otherwise left alone.
      const scope = input.booking_scope ?? (branchId === room.branch_id ? room.booking_scope : scopeForBranch(branchId));
      assertScope(caller, scope, room.booking_scope, branchId);
      await db.$transaction(async (tx: any) => {
        await tx.meeting_rooms.update({ where: { id }, data: { ...input, booking_scope: scope } });
        await tx.audit_logs.create({ data: audit(id, 'updated', `Updated meeting room ${input.name ?? room.name}`, room.branch_id) });
      });
      return read(id, origin);
    },

    /** Only a room that was never booked can be removed; history is kept by deactivating instead. */
    async remove(caller: RoomCaller, id: string, audit: RoomAudit) {
      const room = await manageable(caller, id);
      await db.$transaction(async (tx: any) => {
        // Updating first locks the row, so a booking cannot arrive between the count and the delete.
        await tx.meeting_rooms.update({ where: { id }, data: { deleted_at: now() } });
        if (await tx.room_bookings.count({ where: { room_id: id } })) throw new ConflictError('This room has bookings, so it cannot be deleted. Deactivate it instead.');
        await tx.audit_logs.create({ data: audit(id, 'deleted', `Removed meeting room ${room.name}`, room.branch_id) });
      });
      return { id };
    },

    async setPhoto(caller: RoomCaller, id: string, body: unknown, audit: RoomAudit, origin?: string) {
      const room = await manageable(caller, id);
      const key = await storeImage(storage, `${PHOTO_PREFIX}${id}`, body, 'Room photo');
      try {
        await savePhoto(id, key, audit, room.branch_id, `Changed the photo of meeting room ${room.name}`);
      } catch (error) {
        await discardImage(storage, PHOTO_PREFIX, key);
        throw error;
      }
      await discardImage(storage, PHOTO_PREFIX, room.image_url);
      return read(id, origin);
    },

    async removePhoto(caller: RoomCaller, id: string, audit: RoomAudit, origin?: string) {
      const room = await manageable(caller, id);
      await savePhoto(id, null, audit, room.branch_id, `Removed the photo of meeting room ${room.name}`);
      await discardImage(storage, PHOTO_PREFIX, room.image_url);
      return read(id, origin);
    },

    async impact(caller: RoomCaller, id: string) {
      await manageable(caller, id);
      return { futureBookings: await db.room_bookings.count({ where: futureBookings(id) }) as number };
    },

    async deactivate(caller: RoomCaller, id: string, actorId: string, audit: RoomAudit) {
      const room = await manageable(caller, id);
      const { bookings, cancelled } = await db.$transaction(async (tx: any) => {
        const closed = await tx.meeting_rooms.updateMany({ where: { id, deleted_at: null, deactivated_at: null }, data: { deactivated_at: now() } });
        if (!closed.count) throw new ConflictError('This room is already deactivated');
        const bookings: CancelledBooking[] = await tx.room_bookings.findMany({ where: futureBookings(id),
          select: { id: true, title: true, booked_by: true, date: true, start_time: true } });
        const cancelled: number = bookings.length ? (await tx.room_bookings.updateMany({
          where: { id: { in: bookings.map((booking) => booking.id) }, status: { in: OPEN_STATUSES } },
          data: { status: 'cancelled', cancelled_by: actorId, cancelled_at: now(), rejection_reason: 'Room no longer in use' },
        })).count : 0;
        // audit_logs only accepts a fixed set of actions; 'deactivated' is not one of them.
        await tx.audit_logs.create({ data: audit(id, 'updated', `Deactivated meeting room ${room.name}; cancelled ${cancelled} future booking(s)`, room.branch_id) });
        return { bookings, cancelled };
      });
      try { await notify(bookings, room); }
      catch (error) { logger.warn(`Could not notify bookers of deactivated room ${id}: ${String(error)}`); }
      return { cancelled: cancelled as number };
    },
  };
}

export const meetingRoomAdminService = createMeetingRoomAdminService();
