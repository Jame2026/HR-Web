import { z } from 'zod';

export const CheckInSchema = z.object({
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  /** Optional note stored with the attendance record. */
  notes: z.string().max(2000).optional(),
  /** Optional reason appended to the attendance note for early checkout. */
  earlyReason: z.string().max(1000).optional(),
});

export const CheckOutSchema = CheckInSchema.extend({
  accuracy: z.number().finite().nonnegative().optional(),
  closeOutsideSession: z.boolean().optional(),
  timestamp: z.number().finite().optional(),
});

export const OutsideCheckoutAttachmentSchema = z.object({
  name: z.string().trim().min(1).max(255),
  url: z.url().refine(url => /^https?:\/\//i.test(url), 'Use an HTTP or HTTPS evidence URL'),
}).strict();

/** Direct checkout away from the office; employee and timestamps come from the session/server. */
export const OutsideCheckOutSchema = z.object({
  attachment: OutsideCheckoutAttachmentSchema,
  address: z.string().trim().max(500).nullable().optional(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  accuracy: z.number().finite().nonnegative(),
  reason: z.string().trim().min(1).max(2000),
  earlyReason: z.string().trim().max(1000).optional(),
}).strict().refine(value => value.latitude !== 0 || value.longitude !== 0, { message: 'A valid GPS fix is required' });
export type OutsideCheckOutInput = z.infer<typeof OutsideCheckOutSchema>;

const timeOfDay = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).nullable().optional();

export const AttendanceRecordCreateSchema = z.object({
  employee_id: z.uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  clock_in: timeOfDay,
  clock_out: timeOfDay,
  break_out: timeOfDay,
  break_in: timeOfDay,
  status: z.string().trim().min(1).max(32),
  late_minutes: z.number().int().min(0).max(1440).optional(),
  notes: z.string().max(2000).nullable().optional(),
  work_location_id: z.uuid().nullable().optional(),
}).strict();

export const AttendanceRecordUpdateSchema = z.object({
  clock_in: timeOfDay,
  clock_out: timeOfDay,
  break_out: timeOfDay,
  break_in: timeOfDay,
  status: z.string().trim().min(1).max(32),
  late_minutes: z.number().int().min(0).max(1440).optional(),
  notes: z.string().max(2000).nullable().optional(),
  work_location_id: z.uuid().nullable().optional(),
}).strict();

export type CheckInDTO = z.infer<typeof CheckInSchema>;
