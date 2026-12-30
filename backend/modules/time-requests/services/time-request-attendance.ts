import type { Prisma, time_requests } from '@prisma/client';
import { loadAttendanceDay } from '../../attendance/services/self-attendance-context.js';
import { stampChanges } from '../../attendance/services/record-source.js';
import { adjustmentSchedule, calculateAdjustedAttendance } from './time-request-calculation.js';

function describeChangedPunches(changedIn: boolean, changedOut: boolean) {
  if (changedIn && changedOut) return 'both';
  if (changedIn) return 'in';
  if (changedOut) return 'out';
  return 'none';
}

export async function syncTimeRequestAttendance(tx: Prisma.TransactionClient, request: time_requests, approverName: string) {
  const date = request.date.toISOString().slice(0, 10);
  const lockKey = `check-in:${request.employee_id}:${date}`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;
  await tx.$executeRaw`SELECT id FROM public.attendance_records WHERE employee_id = ${request.employee_id}::uuid AND date = ${request.date} FOR UPDATE`;
  const existing = await tx.attendance_records.findUnique({ where: { employee_id_date: { employee_id: request.employee_id, date: request.date } } });
  const active = existing?.deleted_at ? null : existing;
  const locationId = request.work_location_id || active?.work_location_id;
  const { ctx, assignmentRules, defaultWorkLocationId } = await loadAttendanceDay(request.employee_id, date, tx, locationId);
  const punches = {
    clock_in: request.request_type !== 'out' && request.requested_time_in ? request.requested_time_in : active?.clock_in ?? null,
    clock_out: request.request_type !== 'in' && request.requested_time_out ? request.requested_time_out : active?.clock_out ?? null,
    break_out: active?.break_out ?? null, break_in: active?.break_in ?? null,
  };
  const changedIn = punches.clock_in?.getTime() !== active?.clock_in?.getTime();
  const changedOut = punches.clock_out?.getTime() !== active?.clock_out?.getTime();
  const changedPunches = describeChangedPunches(changedIn, changedOut);
  const data = {
    ...stampChanges(active, punches, 'time_request', approverName),
    ...punches, ...calculateAdjustedAttendance(punches, adjustmentSchedule(ctx, assignmentRules)),
    work_location_id: locationId || defaultWorkLocationId,
    clock_in_branch_id: request.branch_id || active?.clock_in_branch_id || null,
    notes: [active?.notes, `[Time Request] Approved by ${approverName} | Punches: ${changedPunches} | Reason: ${request.reason}`].filter(Boolean).join(' | '),
    deleted_at: null,
  };
  await tx.attendance_records.upsert({
    where: { employee_id_date: { employee_id: request.employee_id, date: request.date } },
    update: data, create: { ...data, employee_id: request.employee_id, date: request.date },
  });
}
