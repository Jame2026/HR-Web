import { Router, type Request } from 'express';
import { z } from 'zod';
import { assertRecordAccess, requireModuleAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { ValidationError } from '../../../../utils/http-error.js';
import { prisma } from '../../../../config/database.js';
import { settingsFromRows, WORK_SCHEDULE_KEYS } from '../../../attendance/services/web-attendance-rules.js';
import { getHttpsStorageProxyOrigin } from '../../../documents-storage/controllers/storage.controller.js';
import { bookingActor, bookingAudit, canApproveBookings, canManageRooms, roomInput, roomPatchInput, uuid } from '../../shared/booking-helpers.js';
import { parse, reply } from '../../shared/reply.js';
import { rawImageBody } from '../../shared/stored-image.js';
import { meetingRoomAdminService as rooms, type RoomAudit, type RoomCaller } from '../services/meeting-room-admin.service.js';

const moduleAccess = (req: Request) => requireModuleAccess(req, 'meeting-rooms');
const roomId = (req: Request) => parse(uuid, req.params.roomId, 'Invalid room ID');
const audit = (req: Request): RoomAudit => (...entry) => bookingAudit(req, ...entry);
const origin = (req: Request) => getHttpsStorageProxyOrigin(req);
async function caller(req: Request): Promise<RoomCaller> {
  const access = await moduleAccess(req);
  return { ...access, canManage: await canManageRooms(req, access) };
}

const router = Router();
router.get('/meeting-rooms/permissions', reply(async (req) => {
  const access = await moduleAccess(req);
  return { canManageRooms: await canManageRooms(req, access), canApprove: await canApproveBookings(req),
    canCompanyWide: access.global, branchId: access.branchId ?? null };
}));
router.get('/meeting-rooms/schedule', reply(async (req) => {
  await moduleAccess(req);
  const rows = await prisma.system_settings.findMany({ where: { key: { in: WORK_SCHEDULE_KEYS } }, select: { key: true, value: true } });
  const settings = settingsFromRows(rows);
  // The booking day runs to 18:00 when unset, unlike attendance's 17:00 shift default.
  const hasEnd = rows.some((row) => row.key === 'work_end_time' && row.value);
  return { startTime: settings.workStartTime, endTime: hasEnd ? settings.workEndTime : '18:00', timezone: settings.timezone };
}));
router.get('/meeting-rooms/rooms', reply(async (req) => {
  const query = parse(z.object({ branchId: uuid.optional() }).strict(), req.query, 'Invalid room query');
  const access = await moduleAccess(req);
  if (query.branchId) assertRecordAccess(access, { branchId: query.branchId }, { allowOwn: false });
  return rooms.list(query.branchId || access.branchId, origin(req));
}));
router.post('/meeting-rooms/rooms', reply(async (req) => {
  const input = parse(roomInput, req.body, 'Invalid meeting room');
  return rooms.create(await caller(req), input, audit(req), origin(req));
}, 201));
router.put('/meeting-rooms/rooms/:roomId', reply(async (req) => {
  const id = roomId(req);
  const input = parse(roomPatchInput, req.body, 'Invalid meeting room update');
  if (!Object.keys(input).length) throw new ValidationError('Invalid meeting room update');
  return rooms.update(await caller(req), id, input, audit(req), origin(req));
}));
router.delete('/meeting-rooms/rooms/:roomId', reply(async (req) => {
  const id = roomId(req);
  return rooms.remove(await caller(req), id, audit(req));
}));
router.put('/meeting-rooms/rooms/:roomId/photo', rawImageBody('Room photo must be 5 MB or smaller'), reply(async (req) => {
  const id = roomId(req);
  return rooms.setPhoto(await caller(req), id, req.body, audit(req), origin(req));
}));
router.delete('/meeting-rooms/rooms/:roomId/photo', reply(async (req) => {
  const id = roomId(req);
  return rooms.removePhoto(await caller(req), id, audit(req), origin(req));
}));
router.get('/meeting-rooms/rooms/:roomId/impact', reply(async (req) => {
  const id = roomId(req);
  return rooms.impact(await caller(req), id);
}));
router.post('/meeting-rooms/rooms/:roomId/deactivate', reply(async (req) => {
  const id = roomId(req);
  const access = await caller(req);
  const actor = await bookingActor(req);
  return rooms.deactivate(access, id, actor.id, audit(req));
}));

export const meetingRoomAdminController = router;
