import { z } from 'zod';

export const CreateLeaveSchema = z.object({
  leaveTypeId: z.uuid('Invalid leave type ID'),
  startDate: z.iso.date('Invalid start date format'),
  endDate: z.iso.date('Invalid end date format'),
  days: z.number().positive('Days must be greater than 0').max(366, 'Days must not exceed 366'),
  reason: z.string().max(500).optional(),
  period: z.enum(['daily', 'hourly', 'half']).optional(),
  start_minute: z.number().int().min(0).max(1439).optional(),
  end_minute: z.number().int().min(0).max(1439).optional(),
}).strict().refine((value) => value.startDate <= value.endDate, {
  message: 'startDate must not be after endDate',
  path: ['endDate'],
});

export type CreateLeaveDTO = z.infer<typeof CreateLeaveSchema>;
