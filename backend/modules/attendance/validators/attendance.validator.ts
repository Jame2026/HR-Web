import { z } from 'zod';

/**
 * A reason the employee types. Whitespace is trimmed before checking, so a
 * blank reason can never satisfy a required field, and at least one letter or
 * digit is required in UTF-8 terms so Khmer counts as content.
 */
const reasonText = (max: number) => z.string()
  .max(max, `Keep the reason under ${max} characters`)
  .transform((value) => value.trim())
  .refine((value) => value.length === 0 || /[\p{L}\p{N}]/u.test(value), {
    message: 'The reason needs at least one letter or digit',
  })
  .optional();

/** Late and early reasons are capped at 500 characters by the product rule. */
const REASON_MAX = 500;

export const CheckInSchema = z.object({
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  /** Optional note stored with the attendance record. */
  notes: z.string().max(2000).optional(),
  /**
   * Required by the server once the check-in reaches shift start + grace.
   * The shift comes from the employee's own template for today (shift-window.ts).
   */
  lateReason: reasonText(REASON_MAX),
  /** Optional reason for finishing before the shift end. */
  earlyReason: reasonText(1000),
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
