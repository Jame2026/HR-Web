import type { Prisma } from '@prisma/client';
import { ValidationError } from '../../../utils/http-error.js';
import { stampOut } from './record-source.js';
import type { OutsideCheckOutInput } from '../validators/attendance.validator.js';
import { toMin, zonedParts, type DayContext } from './web-attendance-rules.js';
import { day0 } from './self-attendance-context.js';
import { outsideMediaEntry } from './outside-checkout-rules.js';

export const timeOfDay = (hhmmss: string) => new Date(`1970-01-01T${hhmmss}Z`);

export function secondsOf(time: string): number {
  const [h = '0', m = '0', s = '0'] = time.split(':');
  return (Number(h) || 0) * 3600 + (Number(m) || 0) * 60 + (Number(s) || 0);
}

/** The zoned instant for a calendar day plus a wall-clock time of day (e.g. an office clock-in). */
export function zonedInstant(ymd: string, time: string, timeZone: string): Date {
  const [h = '0', m = '0', s = '0'] = time.split(':');
  const asUtc = Date.UTC(Number(ymd.slice(0, 4)), Number(ymd.slice(5, 7)) - 1, Number(ymd.slice(8, 10)), Number(h) || 0, Number(m) || 0, Number(s) || 0);
  const parts = zonedParts(new Date(asUtc), timeZone);
  const rendered = Date.UTC(Number(parts.ymd.slice(0, 4)), Number(parts.ymd.slice(5, 7)) - 1, Number(parts.ymd.slice(8, 10)), parts.hh, parts.mm, parts.ss);
  return new Date(asUtc + (asUtc - rendered));
}

export function clockInSecondsForRecord(
  clockIn: Date | string | null | undefined,
  inTime: string | null,
): number | null {
  if (clockIn instanceof Date) return secondsOf(clockIn.toISOString().slice(11, 19));
  if (!clockIn || !inTime) return null;
  return toMin(inTime) * 60;
}

export async function findActiveOutsideSession(
  db: Pick<Prisma.TransactionClient, 'working_outside'>,
  employeeId: string,
  dateYmd: string,
) {
  const outsideStart = new Date(`${dateYmd}T00:00:00.000Z`);
  const outsideEnd = new Date(outsideStart);
  outsideEnd.setUTCDate(outsideEnd.getUTCDate() + 1);
  return db.working_outside.findFirst({
    where: {
      employee_id: employeeId,
      deleted_at: null,
      work_status: 'checked_in',
      OR: [
        { work_date: day0(dateYmd) },
        { work_checked_in_at: { gte: outsideStart, lt: outsideEnd } },
        { created_at: { gte: outsideStart, lt: outsideEnd } },
      ],
    },
    select: { id: true, work_checked_in_at: true },
  });
}

export function buildCheckoutNotes(params: {
  existingNotes: string | null | undefined;
  activeOutsideId: string | null;
  outside: OutsideCheckOutInput | undefined;
  checkoutTime: string;
  earlyMinutes: number;
  reason: string;
}): string | null {
  const lines: string[] = [];
  if (params.existingNotes) lines.push(params.existingNotes);
  if (params.activeOutsideId) {
    lines.push(
      '[Work location] Office + Outside',
      '[Checkout location] Office',
      `Outside session ${params.activeOutsideId} ended at office ${params.checkoutTime}`,
    );
  }
  if (params.outside) {
    const locationText = params.outside.address || `${params.outside.latitude}, ${params.outside.longitude}`;
    lines.push(
      '[Checkout location] Outside',
      `Outside checkout reason: ${params.outside.reason.replace(/\s+/g, ' ')}`,
      `Outside checkout location: ${locationText.replace(/\s+/g, ' ')}`,
      `Outside checkout evidence: ${params.outside.attachment.url}`,
      `Outside checkout attachment: ${params.outside.attachment.name.replace(/\s+/g, ' ')}`,
    );
  }
  if (params.earlyMinutes > 0 && params.reason) lines.push(`Early checkout reason: ${params.reason}`);
  return lines.length > 0 ? lines.join('\n') : null;
}

export function buildCheckoutFields(params: {
  checkoutTime: Date;
  hours: number;
  earlyMinutes: number;
  notes: string | null;
  input: { accuracy?: number; latitude?: number; longitude?: number };
  activeOutsideId: string | null;
  outside: OutsideCheckOutInput | undefined;
  reason: string;
}) {
  const base = {
    ...stampOut('self'),
    clock_out: params.checkoutTime,
    hours_worked: params.hours,
    early_leave_minutes: params.earlyMinutes,
    notes: params.notes,
    current_status: 'checked_out',
    clock_out_latitude: params.input.latitude ?? null,
    clock_out_longitude: params.input.longitude ?? null,
  };
  if (params.outside) {
    return {
      ...base,
      clock_out_accuracy_m: params.outside.accuracy,
      clock_out_branch_id: null,
      early_checkout_reason: params.reason || null,
    };
  }
  if (params.activeOutsideId) {
    return { ...base, clock_out_accuracy_m: params.input.accuracy, early_checkout_reason: params.reason || null };
  }
  return base;
}

export async function recordOutsideCheckoutSession(
  tx: Prisma.TransactionClient,
  params: {
    employeeId: string;
    ctx: DayContext;
    outside: OutsideCheckOutInput;
    today: Prisma.attendance_recordsGetPayload<object> | null;
    inTime: string | null;
    now: Date;
  },
): Promise<void> {
  const existingOutside = await tx.working_outside.findFirst({
    where: { employee_id: params.employeeId, work_date: day0(params.ctx.date), deleted_at: null, work_status: 'checked_out' },
    select: { id: true },
  });
  if (existingOutside) return;
  const employee = await tx.employees.findFirst({ where: { id: params.employeeId, deleted_at: null }, select: { branch_id: true } });
  if (!employee) throw new ValidationError('Employee record not found');
  const checkInInstant = params.inTime && params.today?.clock_in
    ? zonedInstant(params.ctx.date, params.inTime, params.ctx.settings.timezone)
    : null;
  await tx.working_outside.create({
    data: {
      employee_id: params.employeeId,
      assigned_by: params.employeeId,
      branch_id: employee.branch_id,
      work_type: 'Outside Work',
      title: params.outside.reason ? params.outside.reason.slice(0, 200) : 'Working Outside',
      description: params.outside.reason || null,
      work_date: day0(params.ctx.date),
      status: 'done',
      work_status: 'checked_out',
      work_checked_in_at: checkInInstant,
      work_checked_out_at: params.now,
      work_lat: params.today?.clock_in_latitude ?? null,
      work_lng: params.today?.clock_in_longitude ?? null,
      work_accuracy_m: params.today?.clock_in_accuracy_m ?? null,
      work_check_out_lat: params.outside.latitude,
      work_check_out_lng: params.outside.longitude,
      work_check_out_accuracy_m: params.outside.accuracy,
      work_check_out_address: params.outside.address ?? null,
      work_check_out_media_urls: [outsideMediaEntry(params.outside.attachment)],
      created_at: params.now,
      updated_at: params.now,
    },
  });
}
