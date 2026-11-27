import { z } from 'zod';
import { OutsideCheckoutAttachmentSchema } from './attendance.validator.js';
import { uuidSchema } from '../../../validators/missions.validator.js';

const workStatusEnum = z.enum(['pending', 'checked_in', 'checked_out']);

export const ListOutsideSchema = z.object({
  employeeId:  z.string().optional(),
  work_status: workStatusEnum.optional(),
}).strict();

export const CreateOutsideSchema = z.object({
  employeeId: uuidSchema.optional(),
  title: z.string().trim().min(1).max(200),
  description: z.string().max(20000).nullable().optional(),
  workDate: z.iso.date(),
  address: z.string().trim().max(500).nullable().optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  accuracyM: z.number().int().min(0).nullable().optional(),
  requestApproval: z.boolean().default(false),
}).strict().refine((value) => (value.latitude == null) === (value.longitude == null), {
  message: 'Latitude and longitude must be provided together', path: ['latitude'],
}).refine((value) => value.requestApproval || Boolean(value.employeeId), {
  message: 'Employee is required when creating a working-outside task', path: ['employeeId'],
});

const gpsFields = {
  record_id:     uuidSchema.optional(),
  employee_code: z.string().trim().min(1).optional(),
  latitude:      z.number().min(-90).max(90),
  longitude:     z.number().min(-180).max(180),
  accuracy_m:    z.number().int().min(0).nullable().optional(),
  address:       z.string().trim().max(500).nullable().optional(),
  image_url:     z.url().nullable().optional(),
  media_urls:    z.array(z.url()).max(20).optional(),
};

export const CheckInSchema  = z.object({
  ...gpsFields,
  // Optional guided check-in reason. Stored on the record so the session shows why
  // the employee was working outside; callers that omit it are unaffected.
  reason: z.string().trim().max(2000).nullable().optional(),
}).strict().refine(
  (d) => Boolean(d.record_id || d.employee_code),
  { message: 'Provide either record_id (UUID) or employee_code' }
);
export const CheckOutSchema = z.object({ ...gpsFields, reason: z.string().trim().min(1).max(2000).optional(), attachment: OutsideCheckoutAttachmentSchema.optional(), finish_day: z.boolean().optional(), early_reason: z.string().trim().max(2000).optional() }).strict().refine(
  (d) => Boolean(d.record_id || d.employee_code),
  { message: 'Provide either record_id (UUID) or employee_code' }
);

export type ListOutsideQuery = z.infer<typeof ListOutsideSchema>;
export type CreateOutsideDTO = z.infer<typeof CreateOutsideSchema>;
export type CheckInDTO       = z.infer<typeof CheckInSchema>;
export type CheckOutDTO      = z.infer<typeof CheckOutSchema>;
