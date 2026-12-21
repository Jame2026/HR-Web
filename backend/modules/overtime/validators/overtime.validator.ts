import { z } from 'zod';

const clockTime = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/);

export const overtimeListQuerySchema = z.object({
  branchId: z.uuid().optional(),
  employeeId: z.uuid().optional(),
}).strict();

export const overtimeCreateSchema = z.object({
  mode: z.enum(['direct', 'request', 'request_for']).optional(),
  employee_id: z.uuid(),
  overtime_type: z.string().trim().min(1).max(100),
  from_date: z.iso.date(),
  to_date: z.iso.date(),
  time_in: clockTime,
  time_out: clockTime,
  break_minutes: z.number().int().min(0).max(1440).default(0),
  reason: z.string().trim().min(1).max(2000),
  remark: z.string().trim().max(2000).nullable().optional(),
  attachment_url: z.string().max(2048).regex(/^(https?:\/\/|\/(?!\/))/, 'Attachment must be an http(s) URL or a site path').nullable().optional(),
  attachment_name: z.string().max(255).nullable().optional(),
  status: z.enum(['pending', 'approved', 'rejected']).default('pending'),
  approver_employee_id: z.uuid().nullable().optional(),
  approval_date: z.iso.date().nullable().optional(),
  rejection_reason: z.string().trim().max(2000).nullable().optional(),
}).strict().refine((value) => value.from_date <= value.to_date, { message: 'from_date must not be after to_date', path: ['to_date'] });

export const overtimeStatusSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  rejection_reason: z.string().trim().max(2000).nullable().optional(),
}).strict();

export const overtimeVoidSchema = z.object({
  remark: z.string().trim().min(1).max(2000),
  version: z.number().int().nonnegative().optional(),
}).strict();

export type OvertimeCreateInput = z.infer<typeof overtimeCreateSchema>;
export type OvertimeStatusInput = z.infer<typeof overtimeStatusSchema>;
export type OvertimeVoidInput = z.infer<typeof overtimeVoidSchema>;
