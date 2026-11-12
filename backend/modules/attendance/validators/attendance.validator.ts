import { z } from 'zod';

export const CheckInSchema = z.object({
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  /** Required as the arrival reason when checking in late beyond the grace period. */
  notes: z.string().max(2000).optional(),
  /** Required when checking out early beyond the grace period. */
  earlyReason: z.string().max(1000).optional(),
});

const timeOfDay = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).nullable().optional();

export const AttendanceRecordCreateSchema = z.object({
  employee_id: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  clock_in: timeOfDay,
  clock_out: timeOfDay,
  break_out: timeOfDay,
  break_in: timeOfDay,
  status: z.string().trim().min(1).max(32),
  late_minutes: z.number().int().min(0).max(1440).optional(),
  notes: z.string().max(2000).nullable().optional(),
  work_location_id: z.string().uuid().nullable().optional(),
}).strict();

export const AttendanceRecordUpdateSchema = z.object({
  clock_in: timeOfDay,
  clock_out: timeOfDay,
  break_out: timeOfDay,
  break_in: timeOfDay,
  status: z.string().trim().min(1).max(32),
  late_minutes: z.number().int().min(0).max(1440).optional(),
  notes: z.string().max(2000).nullable().optional(),
  work_location_id: z.string().uuid().nullable().optional(),
}).strict();

export type CheckInDTO = z.infer<typeof CheckInSchema>;
