import { Prisma } from '@prisma/client';
import { prisma } from '../../../../config/database.js';
import { ConflictError } from '../../../../utils/http-error.js';

type Delegate = Record<string, (...args: any[]) => Promise<any>>;
const model = (name: string) => (prisma as unknown as Record<string, Delegate>)[name];
const minutes = (value: string) => { const [hour, minute] = value.split(':').map(Number); return hour * 60 + minute; };
const timeString = (value: Date | string) => value instanceof Date ? value.toISOString().slice(11, 16) : value.slice(0, 5);
const timeDate = (value: string) => {
  const time = value.length === 5 ? `${value}:00` : value;
  return new Date(`1970-01-01T${time}.000Z`);
};

/** Share-locks the room until the transaction ends, so it cannot be deactivated or removed while a booking is written. */
export async function assertRoomOpen(tx: Prisma.TransactionClient, roomId: string) {
  const [room] = await tx.$queryRaw<Array<{ deleted_at: Date | null; deactivated_at: Date | null }>>`SELECT deleted_at, deactivated_at FROM public.meeting_rooms WHERE id = ${roomId}::uuid FOR SHARE`;
  if (!room || room.deleted_at || room.deactivated_at) throw new ConflictError('This room is no longer in use');
}

/** Persistence boundary for meeting-room bookings and training schedules. */
export class TrainingRoomDataService {
  findFirst(name: string, args: unknown): Promise<any> { return model(name).findFirst(args); }
  findUnique(name: string, args: unknown): Promise<any> { return model(name).findUnique(args); }
  findMany(name: string, args: unknown): Promise<any[]> { return model(name).findMany(args); }
  transaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>, options?: { maxWait?: number; timeout?: number; isolationLevel?: Prisma.TransactionIsolationLevel }): Promise<T> { return prisma.$transaction(work, options); }
  queryRaw<T>(strings: TemplateStringsArray, ...values: unknown[]): Promise<T> { return prisma.$queryRaw<T>(strings, ...values); }

  async cancelBooking(input: { id: string; status: string; actorId: string; reason: string; audit: Record<string, unknown> }) {
    return prisma.$transaction(async (tx) => {
      const result = await tx.room_bookings.updateMany({ where: { id: input.id, status: input.status, deleted_at: null }, data: { status: 'cancelled', cancelled_by: input.actorId, cancelled_at: new Date(), rejection_reason: input.reason } });
      if (!result.count) throw new ConflictError('Booking changed; reload and try again');
      await tx.audit_logs.create({ data: input.audit as Prisma.audit_logsCreateInput });
      return tx.room_bookings.findUnique({ where: { id: input.id } });
    });
  }

  createBooking(input: { actorId: string; idempotencyKey: string; requestHash: string; roomId: string; dateText: string; date: Date; startTime: string; endTime: string; data: Record<string, unknown>; branchId: string | null; auditBase: Record<string, unknown> }) {
    return prisma.$transaction(async (tx) => {
      const idempotencyLockKey = `${input.actorId}:${input.idempotencyKey}`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${idempotencyLockKey}, 0))`;
      const previous = await tx.$queryRaw<Array<{ request_hash: string; booking_id: string }>>`SELECT request_hash, booking_id FROM public.room_booking_idempotency WHERE actor_employee_id = ${input.actorId}::uuid AND idempotency_key = ${input.idempotencyKey}::uuid`;
      if (previous.length) {
        if (previous[0].request_hash !== input.requestHash) throw new ConflictError('Idempotency key was already used with a different booking request');
        const existing = await tx.room_bookings.findFirst({ where: { id: previous[0].booking_id, deleted_at: null } });
        if (existing) return existing;
        throw new ConflictError('The original booking request is no longer available');
      }
      const roomLockKey = `${input.roomId}:${input.dateText}`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${roomLockKey}, 0))`;
      await assertRoomOpen(tx, input.roomId);
      const overlaps = await tx.room_bookings.findMany({ where: { room_id: input.roomId, date: input.date, deleted_at: null, status: { notIn: ['rejected', 'cancelled'] } }, select: { start_time: true, end_time: true } });
      if (overlaps.some((row) => minutes(timeString(row.start_time)) < minutes(input.endTime) && minutes(timeString(row.end_time)) > minutes(input.startTime))) throw new ConflictError('Room is already booked during this time');
      const created = await tx.room_bookings.create({ data: { ...input.data, start_time: timeDate(input.startTime), end_time: timeDate(input.endTime), date: input.date, booked_by: input.actorId, status: 'pending' } as unknown as Prisma.room_bookingsCreateInput });
      await tx.audit_logs.create({ data: { ...input.auditBase, entity_id: created.id, description: `Requested room booking: ${created.title}` } as Prisma.audit_logsCreateInput });
      await tx.$executeRaw`INSERT INTO public.room_booking_idempotency (actor_employee_id, idempotency_key, request_hash, booking_id) VALUES (${input.actorId}::uuid, ${input.idempotencyKey}::uuid, ${input.requestHash}, ${created.id}::uuid)`;
      return created;
    }, { timeout: 10000 });
  }

  editBooking(input: { id: string; roomId: string; dateText: string; date: Date; startTime: string; endTime: string; data: Record<string, unknown>; auditBase: Record<string, unknown> }) {
    return prisma.$transaction(async (tx) => {
      const roomLockKey = `${input.roomId}:${input.dateText}`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${roomLockKey}, 0))`;
      await assertRoomOpen(tx, input.roomId);
      const overlaps = await tx.room_bookings.findMany({ where: { room_id: input.roomId, date: input.date, id: { not: input.id }, deleted_at: null, status: { notIn: ['rejected', 'cancelled'] } }, select: { start_time: true, end_time: true } });
      if (overlaps.some((row) => minutes(timeString(row.start_time)) < minutes(input.endTime) && minutes(timeString(row.end_time)) > minutes(input.startTime))) throw new ConflictError('Room is already booked during this time');
      const saved = await tx.room_bookings.update({ where: { id: input.id }, data: { ...input.data, date: input.date, start_time: timeDate(input.startTime), end_time: timeDate(input.endTime) } as Prisma.room_bookingsUpdateInput });
      await tx.audit_logs.create({ data: { ...input.auditBase, entity_id: saved.id, description: `Updated room booking: ${saved.title}` } as Prisma.audit_logsCreateInput });
      return saved;
    }, { timeout: 10000 });
  }
}

export const trainingRoomDataService = new TrainingRoomDataService();
