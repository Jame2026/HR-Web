import type { Request } from 'express';
import { z } from 'zod';
import { ForbiddenError, ValidationError } from '../../../utils/http-error.js';
import { trainingRoomDataService } from './services/training-room-data.service.js';
export const uuid = z.uuid();
export const dateOnly = z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
});
export const timeOnly = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/);
export const syncSchema = z.object({
  room_id: uuid.nullable(), attendees_count: z.number().int().min(1).max(10000).nullable().optional(),
  special_requirements: z.string().max(4000).nullable().optional(), refreshments: z.string().max(4000).nullable().optional(),
}).strict();
export const roomInput = z.object({ name: z.string().trim().min(1).max(120), capacity: z.number().int().min(1).max(10000),
  floor: z.number().int().min(0).max(200), color: z.string().regex(/^#[0-9a-fA-F]{6}$/), amenities: z.array(z.string().trim().min(1).max(80)).max(50),
  branch_id: uuid, booking_scope: z.enum(['company', 'branch']).optional() }).strict();
export const roomPatchInput = roomInput.partial().strict();
export type RoomInput = z.output<typeof roomInput>;
export type RoomPatch = z.output<typeof roomPatchInput>;
export const bookingInput = z.object({ room_id: uuid, title: z.string().trim().min(1).max(200), date: dateOnly,
  start_time: timeOnly, end_time: timeOnly, attendees_count: z.number().int().min(1).max(10000),
  special_requirements: z.string().max(4000).nullable(), refreshments: z.string().max(4000).nullable() }).strict();
export const bookingPatchInput = z.object({ room_id: uuid.optional(), title: z.string().trim().min(1).max(200).optional(), date: dateOnly.optional(),
  start_time: timeOnly.optional(), end_time: timeOnly.optional(), attendees_count: z.number().int().min(1).max(10000).optional(),
  special_requirements: z.string().max(4000).nullable().optional(), refreshments: z.string().max(4000).nullable().optional() })
  .strict().refine((value) => Object.keys(value).length > 0, { message: 'At least one booking field must be provided' });
export const bookingDecision = z.object({ status: z.enum(['approved', 'rejected', 'cancelled']), reason: z.string().trim().max(1000).optional(),
  approved_requirements: z.string().max(4000).optional(), declined_requirements: z.string().max(4000).optional(),
  approved_refreshments: z.string().max(4000).optional(), declined_refreshments: z.string().max(4000).optional(), approval_notes: z.string().max(4000).nullable().optional(),
  synthetic: z.object({ room_id: uuid, date: dateOnly, start_time: timeOnly, end_time: timeOnly, title: z.string().trim().min(1).max(200), attendees_count: z.number().int().min(1).max(10000) }).strict().optional() }).strict();

export function minutes(value: string) {
  const [hour, minute] = value.split(':').map(Number);
  return hour * 60 + minute;
}
export function timeString(value: Date | string) {
  if (value instanceof Date) return value.toISOString().slice(11, 16);
  return value.slice(0, 5);
}
export function timeDate(value: string) {
  const time = value.length === 5 ? `${value}:00` : value;
  return new Date(`1970-01-01T${time}.000Z`);
}
const TRAINING_TITLE_PREFIX = '🎓 Training:';
export function bookingTitle(title: string) { return `${TRAINING_TITLE_PREFIX} ${title}`; }
export function assertRegularBookingTitle(title: string) {
  if (title.trim().startsWith(TRAINING_TITLE_PREFIX)) throw new ForbiddenError('Training room bookings are managed from the training course');
}
export function todayInPhnomPenh(at = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Phnom_Penh' }).format(at);
}
export function timeInPhnomPenh(at = new Date()) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Phnom_Penh', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(at);
}
export function assertNotPastDate(date: string) {
  if (date < todayInPhnomPenh()) throw new ValidationError('Bookings cannot be made for a past date');
}
export async function canManageRooms(req: Request, access: { global: boolean }) {
  return access.global || canApproveBookings(req);
}
export function bookingAudit(req: Request, id: string, action: string, description: string, branchId: string | null) {
  return {
    module: 'meeting_rooms', entity_type: 'room_booking', entity_id: id, action, description, branch_id: branchId,
    actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff',
  };
}
export async function bookingActor(req: Request) {
  const query: any = req.user?.employeeId
    ? { where: { id: req.user.employeeId, deleted_at: null }, select: { id: true } }
    : { where: { deleted_at: null, OR: [{ id: req.user!.id }, ...(req.user?.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : [])] }, select: { id: true } };
  const employee = await trainingRoomDataService.findFirst('employees', query);
  if (!employee) throw new ValidationError('A linked employee account is required');
  return employee;
}
export async function canApproveBookings(req: Request) {
  const assignment = await trainingRoomDataService.findFirst('user_role_assignments', {
    where: { deleted_at: null, OR: [{ user_id: req.user!.id }, ...(req.user?.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : [])] },
    select: { app_roles: { select: { name: true, is_admin: true, meeting_rooms_approve: true, allowed_modules: true } } }, orderBy: { updated_at: 'desc' },
  });
  const role = assignment?.app_roles;
  return Boolean(role && (role.is_admin || role.meeting_rooms_approve || role.allowed_modules.includes('*') || ['Admin', 'Super Admin', 'HR Manager'].includes(role.name)));
}
export function timeMinutes(value: string) { return minutes(value); }

