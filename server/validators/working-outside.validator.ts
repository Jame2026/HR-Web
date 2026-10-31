import { z } from 'zod';
import { uuidSchema } from './missions.validator.js';

const workStatusEnum = z.enum(['pending', 'checked_in', 'checked_out']);

export const ListOutsideSchema = z.object({
  employeeId:  z.string().optional(),
  work_status: workStatusEnum.optional(),
}).strict();

const gpsFields = {
  record_id:     uuidSchema.optional(),
  employee_code: z.string().trim().min(1).optional(),
  latitude:      z.number().min(-90).max(90),
  longitude:     z.number().min(-180).max(180),
  accuracy_m:    z.number().int().min(0).nullable().optional(),
  address:       z.string().trim().max(500).nullable().optional(),
  image_url:     z.string().url().nullable().optional(),
  media_urls:    z.array(z.string().url()).max(20).optional(),
};

export const CheckInSchema  = z.object(gpsFields).strict().refine(
  (d) => Boolean(d.record_id || d.employee_code),
  { message: 'Provide either record_id (UUID) or employee_code' }
);
export const CheckOutSchema = z.object(gpsFields).strict().refine(
  (d) => Boolean(d.record_id || d.employee_code),
  { message: 'Provide either record_id (UUID) or employee_code' }
);

export type ListOutsideQuery = z.infer<typeof ListOutsideSchema>;
export type CheckInDTO       = z.infer<typeof CheckInSchema>;
export type CheckOutDTO      = z.infer<typeof CheckOutSchema>;
